import { getValidAccessToken } from "./social-auth";
import { readLocalMedia } from "./media";

/**
 * Publishes a video via TikTok's Content Posting API (direct post, single
 * chunk upload). TikTok has no text-only post type, so this requires a
 * video file among mediaUrls.
 */
export async function postToTikTok(channelId: number, text: string, mediaUrls?: string[]) {
  const videoUrl = mediaUrls?.find((u) => /\.(mp4|mov)$/i.test(u));
  if (!videoUrl) throw new Error("TikTok requires a video file (.mp4 or .mov)");

  const accessToken = await getValidAccessToken("tiktok", channelId);
  const { buffer } = await readLocalMedia(videoUrl);

  const initRes = await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      post_info: {
        title: text.slice(0, 150),
        privacy_level: "PUBLIC_TO_EVERYONE",
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: {
        source: "FILE_UPLOAD",
        video_size: buffer.length,
        chunk_size: buffer.length,
        total_chunk_count: 1,
      },
    }),
  });

  if (!initRes.ok) {
    const err = await initRes.text();
    console.error("TikTok publish init failed:", err);
    throw new Error(`TikTok post failed (${initRes.status}): ${err.slice(0, 300)}`);
  }

  const init = await initRes.json();
  const uploadUrl = init.data?.upload_url;
  if (!uploadUrl) throw new Error("TikTok did not return an upload URL");

  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Range": `bytes 0-${buffer.length - 1}/${buffer.length}`,
    },
    body: new Uint8Array(buffer),
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    console.error("TikTok video upload failed:", err);
    throw new Error(`TikTok video upload failed (${uploadRes.status}): ${err.slice(0, 300)}`);
  }

  return { publishId: init.data.publish_id as string | undefined };
}
