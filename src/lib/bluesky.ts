import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { decryptSecret, encryptSecret } from "./crypto";

const BLUESKY_IDENTIFIER = process.env.BLUESKY_IDENTIFIER || "";
const BLUESKY_APP_PASSWORD = process.env.BLUESKY_APP_PASSWORD || "";
const BLUESKY_SERVICE = "https://bsky.social";
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // Bluesky access JWTs are short-lived (~2h)

export interface BlueskySession {
  accessJwt: string;
  refreshJwt: string;
  did: string;
  handle: string;
}

/** Authenticates with the app's single global Bluesky account. */
export async function createBlueskySession(): Promise<BlueskySession> {
  const res = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: BLUESKY_IDENTIFIER, password: BLUESKY_APP_PASSWORD }),
  });
  if (!res.ok) {
    const err = await res.text();
    console.error("Bluesky session creation failed:", err);
    throw new Error("Failed to authenticate with Bluesky — check BLUESKY_IDENTIFIER/BLUESKY_APP_PASSWORD");
  }
  return res.json();
}

export async function getBlueskyProfile(session: BlueskySession) {
  const res = await fetch(
    `${BLUESKY_SERVICE}/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(session.did)}`,
    { headers: { Authorization: `Bearer ${session.accessJwt}` } }
  );
  if (!res.ok) return null;
  return res.json() as Promise<{ displayName?: string; handle: string; followersCount?: number }>;
}

async function getValidBlueskySession(channelId: number): Promise<BlueskySession> {
  const channelRows = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const channel = channelRows[0];

  if (
    channel?.accessToken &&
    channel.platformUserId &&
    channel.tokenExpiresAt &&
    channel.tokenExpiresAt.getTime() > Date.now() + 60 * 1000
  ) {
    return {
      accessJwt: decryptSecret(channel.accessToken),
      refreshJwt: decryptSecret(channel.refreshToken) || "",
      did: channel.platformUserId,
      handle: channel.handle.replace(/^@/, ""),
    };
  }

  const session = await createBlueskySession();
  if (channel) {
    await db.update(channels).set({
      accessToken: encryptSecret(session.accessJwt),
      refreshToken: encryptSecret(session.refreshJwt),
      platformUserId: session.did,
      tokenExpiresAt: new Date(Date.now() + SESSION_TTL_MS),
    }).where(eq(channels.id, channelId));
  }
  return session;
}

/** Posts a text-only skeet as the app's global Bluesky account. */
export async function postToBluesky(channelId: number, text: string) {
  const session = await getValidBlueskySession(channelId);

  const res = await fetch(`${BLUESKY_SERVICE}/xrpc/com.atproto.repo.createRecord`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.accessJwt}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      repo: session.did,
      collection: "app.bsky.feed.post",
      record: {
        $type: "app.bsky.feed.post",
        text,
        createdAt: new Date().toISOString(),
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Bluesky post failed:", err);
    throw new Error("Failed to post to Bluesky");
  }

  return res.json() as Promise<{ uri: string; cid: string }>;
}
