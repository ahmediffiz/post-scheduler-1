import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPublicMediaUrl } from "./media";

async function getInstagramAccount(channelId: number) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const igUserId = channel?.metadata?.igUserId;
  const pageAccessToken = channel?.metadata?.pageAccessToken;
  if (!igUserId || !pageAccessToken) {
    throw new Error("No Instagram Business account linked to this channel — reconnect it");
  }
  return { igUserId, pageAccessToken };
}

/**
 * Publishes a single image post to Instagram via the two-step Content
 * Publishing API: create a media container, then publish it. Instagram has
 * no text-only post type, so this requires at least one image.
 */
export async function postToInstagram(channelId: number, text: string, mediaUrls?: string[]) {
  if (!mediaUrls || mediaUrls.length === 0) {
    throw new Error("Instagram requires at least one image");
  }
  const { igUserId, pageAccessToken } = await getInstagramAccount(channelId);

  const containerRes = await fetch(`https://graph.facebook.com/v19.0/${igUserId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image_url: getPublicMediaUrl(mediaUrls[0]),
      caption: text,
      access_token: pageAccessToken,
    }),
  });
  if (!containerRes.ok) {
    const err = await containerRes.text();
    console.error("Instagram media container failed:", err);
    throw new Error(`Instagram post failed (${containerRes.status}): ${err.slice(0, 300)}`);
  }
  const { id: creationId } = await containerRes.json();

  const publishRes = await fetch(`https://graph.facebook.com/v19.0/${igUserId}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creation_id: creationId, access_token: pageAccessToken }),
  });
  if (!publishRes.ok) {
    const err = await publishRes.text();
    console.error("Instagram publish failed:", err);
    throw new Error(`Instagram publish failed (${publishRes.status}): ${err.slice(0, 300)}`);
  }

  return publishRes.json() as Promise<{ id: string }>;
}
