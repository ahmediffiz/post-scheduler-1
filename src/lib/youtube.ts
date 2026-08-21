import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";
import { readLocalMedia } from "./media";

/**
 * Uploads a video to the connected YouTube channel via the resumable upload
 * protocol. YouTube has no text-only post type, so this requires a video
 * file among mediaUrls.
 */
export async function postToYoutube(channelId: number, text: string, mediaUrls?: string[]) {
  const videoUrl = mediaUrls?.find((u) => /\.(mp4|mov)$/i.test(u));
  if (!videoUrl) throw new Error("YouTube requires a video file (.mp4 or .mov)");

  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  if (!channel?.metadata?.youtubeChannelId) {
    throw new Error("No YouTube channel linked to this channel — reconnect it");
  }

  const accessToken = await getValidAccessToken("youtube", channelId);
  const { buffer, mimeType } = await readLocalMedia(videoUrl);
  const title = text.split("\n")[0].slice(0, 100) || "Untitled";

  const initRes = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Upload-Content-Type": mimeType,
        "X-Upload-Content-Length": String(buffer.length),
      },
      body: JSON.stringify({
        snippet: { title, description: text },
        status: { privacyStatus: "public" },
      }),
    }
  );

  if (!initRes.ok) {
    const err = await initRes.text();
    console.error("YouTube upload init failed:", err);
    throw new Error(`YouTube upload failed (${initRes.status}): ${err.slice(0, 300)}`);
  }

  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) throw new Error("YouTube did not return an upload URL");

  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": mimeType, "Content-Length": String(buffer.length) },
    body: new Uint8Array(buffer),
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    console.error("YouTube video upload failed:", err);
    throw new Error(`YouTube video upload failed (${uploadRes.status}): ${err.slice(0, 300)}`);
  }

  return uploadRes.json() as Promise<{ id: string }>;
}
