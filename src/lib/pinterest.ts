import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";
import { getPublicMediaUrl } from "./media";

/** Creates a Pin on the board linked at connect time. Requires an image. */
export async function postToPinterest(channelId: number, text: string, mediaUrls?: string[]) {
  if (!mediaUrls || mediaUrls.length === 0) {
    throw new Error("Pinterest requires an image");
  }

  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const boardId = channel?.metadata?.boardId;
  if (!boardId) throw new Error("No Pinterest board linked to this channel — reconnect it");

  const accessToken = await getValidAccessToken("pinterest", channelId);

  const res = await fetch("https://api.pinterest.com/v5/pins", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      board_id: boardId,
      title: text.slice(0, 100),
      description: text,
      media_source: { source_type: "image_url", url: getPublicMediaUrl(mediaUrls[0]) },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Pinterest pin creation failed:", err);
    throw new Error(`Pinterest post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  return res.json() as Promise<{ id: string }>;
}
