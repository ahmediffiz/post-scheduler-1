import { getValidAccessToken } from "./social-auth";
import { readLocalMedia } from "./media";

const MASTODON_INSTANCE = process.env.MASTODON_INSTANCE || "mastodon.social";

async function uploadMastodonMedia(accessToken: string, url: string): Promise<string> {
  const { buffer, mimeType } = await readLocalMedia(url);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: mimeType }), url.split("/").pop() || "media");

  const res = await fetch(`https://${MASTODON_INSTANCE}/api/v2/media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!res.ok) {
    const err = await res.text();
    console.error("Mastodon media upload failed:", err);
    throw new Error("Failed to upload media to Mastodon");
  }
  const data = await res.json();
  return data.id as string;
}

export async function postToMastodon(channelId: number, text: string, mediaUrls?: string[]) {
  const accessToken = await getValidAccessToken("mastodon", channelId);

  let mediaIds: string[] | undefined;
  if (mediaUrls && mediaUrls.length > 0) {
    try {
      mediaIds = [];
      for (const url of mediaUrls.slice(0, 4)) {
        mediaIds.push(await uploadMastodonMedia(accessToken, url));
      }
    } catch (err) {
      console.error("Mastodon media upload failed, posting without media:", err);
      mediaIds = undefined;
    }
  }

  const res = await fetch(`https://${MASTODON_INSTANCE}/api/v1/statuses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: text, media_ids: mediaIds }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Mastodon post failed:", err);
    throw new Error(`Mastodon post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  return res.json() as Promise<{ id: string; url: string }>;
}
