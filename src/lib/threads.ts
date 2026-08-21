import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";
import { getPublicMediaUrl } from "./media";

/** Publishes a thread via the two-step container-then-publish Threads API. */
export async function postToThreads(channelId: number, text: string, mediaUrls?: string[]) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const threadsUserId = channel?.platformUserId;
  if (!threadsUserId) throw new Error("Threads channel is missing its user ID — reconnect it");

  const accessToken = await getValidAccessToken("threads", channelId);

  const containerParams: Record<string, string> = { text, access_token: accessToken };
  if (mediaUrls && mediaUrls.length > 0) {
    containerParams.media_type = "IMAGE";
    containerParams.image_url = getPublicMediaUrl(mediaUrls[0]);
  } else {
    containerParams.media_type = "TEXT";
  }

  const containerRes = await fetch(
    `https://graph.threads.net/v1.0/${threadsUserId}/threads?${new URLSearchParams(containerParams)}`,
    { method: "POST" }
  );
  if (!containerRes.ok) {
    const err = await containerRes.text();
    console.error("Threads container creation failed:", err);
    throw new Error(`Threads post failed (${containerRes.status}): ${err.slice(0, 300)}`);
  }
  const { id: creationId } = await containerRes.json();

  const publishRes = await fetch(
    `https://graph.threads.net/v1.0/${threadsUserId}/threads_publish?${new URLSearchParams({
      creation_id: creationId,
      access_token: accessToken,
    })}`,
    { method: "POST" }
  );
  if (!publishRes.ok) {
    const err = await publishRes.text();
    console.error("Threads publish failed:", err);
    throw new Error(`Threads publish failed (${publishRes.status}): ${err.slice(0, 300)}`);
  }

  return publishRes.json() as Promise<{ id: string }>;
}
