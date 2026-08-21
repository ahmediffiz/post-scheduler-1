import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPublicMediaUrl } from "./media";

async function getFacebookPage(channelId: number) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const pageId = channel?.metadata?.pageId;
  const pageAccessToken = channel?.metadata?.pageAccessToken;
  if (!pageId || !pageAccessToken) {
    throw new Error("No Facebook Page linked to this channel — reconnect it");
  }
  return { pageId, pageAccessToken };
}

/** Posts to the linked Facebook Page's feed — as a photo post if media is attached. */
export async function postToFacebook(channelId: number, text: string, mediaUrls?: string[]) {
  const { pageId, pageAccessToken } = await getFacebookPage(channelId);

  const hasMedia = mediaUrls && mediaUrls.length > 0;
  const endpoint = hasMedia
    ? `https://graph.facebook.com/v19.0/${pageId}/photos`
    : `https://graph.facebook.com/v19.0/${pageId}/feed`;

  const body = hasMedia
    ? { url: getPublicMediaUrl(mediaUrls[0]), caption: text, access_token: pageAccessToken }
    : { message: text, access_token: pageAccessToken };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Facebook post failed:", err);
    throw new Error(`Facebook post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  return res.json() as Promise<{ id: string; post_id?: string }>;
}
