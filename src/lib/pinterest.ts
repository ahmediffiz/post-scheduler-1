import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";
import { getPublicMediaUrl } from "./media";

export type PinterestBoard = { id: string; name: string; privacy?: string };

/**
 * Lists every board the connected account can pin to (GET /v5/boards,
 * boards:read). Follows the `bookmark` cursor so users with more than one
 * page of boards see all of them. Works on Trial access — only pin
 * creation needs Standard.
 */
export async function listPinterestBoards(channelId: number): Promise<PinterestBoard[]> {
  const accessToken = await getValidAccessToken("pinterest", channelId);
  const boards: PinterestBoard[] = [];
  let bookmark: string | undefined;

  do {
    const url = new URL("https://api.pinterest.com/v5/boards");
    url.searchParams.set("page_size", "250");
    if (bookmark) url.searchParams.set("bookmark", bookmark);

    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Couldn't load Pinterest boards (${res.status}): ${err.slice(0, 300)}`);
    }
    const data = (await res.json()) as { items?: PinterestBoard[]; bookmark?: string | null };
    for (const b of data.items || []) boards.push({ id: b.id, name: b.name, privacy: b.privacy });
    bookmark = data.bookmark || undefined;
  } while (bookmark);

  return boards;
}

/**
 * Creates a Pin on `boardId` (picked in compose). Falls back to the board
 * recorded at connect time for posts created before per-post board
 * selection existed. Requires an image.
 */
export async function postToPinterest(channelId: number, text: string, mediaUrls?: string[], boardId?: string) {
  if (!mediaUrls || mediaUrls.length === 0) {
    throw new Error("Pinterest requires an image");
  }

  if (!boardId) {
    const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
    boardId = channel?.metadata?.boardId;
  }
  if (!boardId) throw new Error("No Pinterest board selected for this post — choose one when composing");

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
