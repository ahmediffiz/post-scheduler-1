import crypto from "crypto";
import { readFile } from "fs/promises";
import { join } from "path";
import { db } from "@/db";
import { channels, oauthStates } from "@/db/schema";
import { eq, and } from "drizzle-orm";

const TWITTER_CLIENT_ID = process.env.TWITTER_CLIENT_ID || "";
const TWITTER_CLIENT_SECRET = process.env.TWITTER_CLIENT_SECRET || "";
const SCOPES = "tweet.read tweet.write users.read offline.access";

function generatePKCE() {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export async function getTwitterAuthUrl(userId: number, redirectUri: string) {
  const { verifier, challenge } = generatePKCE();
  const state = crypto.randomBytes(16).toString("hex");

  await db.insert(oauthStates).values({
    state,
    codeVerifier: verifier,
    userId,
    platform: "twitter",
  });

  const authUrl = new URL("https://twitter.com/i/oauth2/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", TWITTER_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", SCOPES);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  return authUrl.toString();
}

export async function exchangeTwitterCode(code: string, state: string, redirectUri: string) {
  const stateRows = await db.select().from(oauthStates).where(eq(oauthStates.state, state)).limit(1);
  if (!stateRows.length) throw new Error("Invalid OAuth state");
  const oauthState = stateRows[0];

  const basicAuth = Buffer.from(`${TWITTER_CLIENT_ID}:${TWITTER_CLIENT_SECRET}`).toString("base64");

  const tokenRes = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${basicAuth}` },
    body: new URLSearchParams({
      code,
      grant_type: "authorization_code",
      client_id: TWITTER_CLIENT_ID,
      redirect_uri: redirectUri,
      code_verifier: oauthState.codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    console.error("Twitter token exchange failed:", err);
    throw new Error("Failed to exchange code for token");
  }

  const tokens = await tokenRes.json();
  const meRes = await fetch("https://api.x.com/2/users/me", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const meData = await meRes.json();
  const twitterUser = meData.data;

  const existing = await db
    .select()
    .from(channels)
    .where(
      and(
        eq(channels.userId, oauthState.userId!),
        eq(channels.platform, "twitter"),
        eq(channels.platformUserId, twitterUser.id)
      )
    )
    .limit(1);

  if (existing.length) {
    await db.update(channels).set({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      connected: true,
      name: twitterUser.name,
      handle: `@${twitterUser.username}`,
    }).where(eq(channels.id, existing[0].id));
  } else {
    await db.insert(channels).values({
      userId: oauthState.userId,
      platform: "twitter",
      name: twitterUser.name,
      handle: `@${twitterUser.username}`,
      platformUserId: twitterUser.id,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      connected: true,
      followers: 0,
    });
  }

  await db.delete(oauthStates).where(eq(oauthStates.id, oauthState.id));
  return { user: twitterUser, userId: oauthState.userId };
}

export async function refreshTwitterToken(channelId: number) {
  const channelRows = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  if (!channelRows.length || !channelRows[0].refreshToken) throw new Error("No refresh token available");
  const channel = channelRows[0];

  const basicAuth = Buffer.from(`${TWITTER_CLIENT_ID}:${TWITTER_CLIENT_SECRET}`).toString("base64");
  const res = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${basicAuth}` },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: channel.refreshToken!,
      client_id: TWITTER_CLIENT_ID,
    }),
  });

  if (!res.ok) throw new Error("Token refresh failed");
  const tokens = await res.json();

  await db.update(channels).set({
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
  }).where(eq(channels.id, channelId));

  return tokens.access_token as string;
}

export async function getValidTwitterToken(channelId: number): Promise<string> {
  const channelRows = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  if (!channelRows.length || !channelRows[0].accessToken) throw new Error("Channel not connected");
  const channel = channelRows[0];

  if (channel.tokenExpiresAt && channel.tokenExpiresAt.getTime() < Date.now() + 5 * 60 * 1000) {
    return refreshTwitterToken(channelId);
  }
  return channel.accessToken!;
}

/**
 * Upload media to Twitter using the v1.1 media upload endpoint.
 * Uses simple upload for images < 5MB.
 */
export async function uploadMediaToTwitter(channelId: number, localUrl: string): Promise<string> {
  const accessToken = await getValidTwitterToken(channelId);

  // Read file from public directory
  const filePath = join(process.cwd(), "public", localUrl);
  const fileBuffer = await readFile(filePath);
  const base64Data = fileBuffer.toString("base64");

  // Determine media type
  const ext = localUrl.split(".").pop()?.toLowerCase() || "";
  const mimeTypes: Record<string, string> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
    gif: "image/gif", webp: "image/webp", mp4: "video/mp4",
  };
  const mediaType = mimeTypes[ext] || "image/jpeg";

  // Use Twitter v1.1 media upload (works with OAuth 2.0 Bearer token for simple uploads)
  const formData = new URLSearchParams();
  formData.set("media_data", base64Data);
  formData.set("media_category", mediaType.startsWith("video") ? "tweet_video" : "tweet_image");

  const res = await fetch("https://upload.twitter.com/1.1/media/upload.json", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formData.toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Twitter media upload failed:", errText);
    throw new Error("Failed to upload media to Twitter");
  }

  const data = await res.json();
  return data.media_id_string;
}

/**
 * Post a tweet, optionally with media
 */
export async function postTweet(channelId: number, text: string, mediaUrls?: string[]) {
  const accessToken = await getValidTwitterToken(channelId);

  // Upload media if provided
  let mediaIds: string[] | undefined;
  if (mediaUrls && mediaUrls.length > 0) {
    try {
      mediaIds = [];
      for (const url of mediaUrls.slice(0, 4)) { // Twitter max 4 images
        const mediaId = await uploadMediaToTwitter(channelId, url);
        mediaIds.push(mediaId);
      }
    } catch (err) {
      console.error("Media upload failed, posting without media:", err);
      mediaIds = undefined;
    }
  }

  const body: Record<string, unknown> = { text };
  if (mediaIds && mediaIds.length > 0) {
    body.media = { media_ids: mediaIds };
  }

  const res = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Tweet post failed:", res.status, err);
    // Surface the real API error (e.g. permission/scope issues, duplicate
    // content, suspended app) instead of a generic message — this was
    // previously swallowed, making failures look like silent no-ops.
    let reason = err;
    try {
      const parsed = JSON.parse(err);
      reason = parsed.detail || parsed.title || parsed.errors?.[0]?.message || err;
    } catch {
      // not JSON, use raw text
    }
    // 403 on this endpoint is almost always the X Developer app's access
    // tier, not a bug — the Free tier does not include write access to
    // POST /2/tweets, only Basic and above do.
    const hint =
      res.status === 403
        ? " — check your X Developer Portal app has a paid tier (Free tier can't post) and Read+Write permissions"
        : "";
    throw new Error(`Twitter post failed (${res.status}): ${reason.slice(0, 300)}${hint}`);
  }

  return res.json();
}
