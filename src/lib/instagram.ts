import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getMimeType, getPublicMediaUrl } from "./media";
import { graphGet, graphPost, NO_FACEBOOK_PAGE_MESSAGE, NO_INSTAGRAM_ACCOUNT_MESSAGE } from "./meta-graph";
import { prepareInstagramImage } from "./instagram-media";

const CONTAINER_POLL_INTERVAL_MS = 5_000;
const CONTAINER_POLL_TIMEOUT_MS = 3 * 60_000;

async function getInstagramAccount(channelId: number) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const pageId = channel?.metadata?.pageId;
  const igUserId = channel?.metadata?.igUserId;
  const pageAccessToken = channel?.metadata?.pageAccessToken;
  if (!pageId || !pageAccessToken) throw new Error(NO_FACEBOOK_PAGE_MESSAGE);
  if (!igUserId) throw new Error(NO_INSTAGRAM_ACCOUNT_MESSAGE);
  return { igUserId, pageAccessToken };
}

function isVideoUrl(url: string): boolean {
  try {
    return getMimeType(new URL(url).pathname).startsWith("video/");
  } catch {
    return getMimeType(url).startsWith("video/");
  }
}

/** Video containers process asynchronously — wait until Instagram reports FINISHED before publishing. */
async function waitForContainer(containerId: string, accessToken: string) {
  const deadline = Date.now() + CONTAINER_POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { status_code, status } = await graphGet<{ status_code?: string; status?: string }>(
      `/${containerId}`,
      { fields: "status_code,status", access_token: accessToken },
      "Instagram container status"
    );
    if (status_code === "FINISHED") return;
    if (status_code === "ERROR" || status_code === "EXPIRED") {
      throw new Error(`Instagram could not process the video (${status_code}${status ? `: ${status}` : ""})`);
    }
    await new Promise((r) => setTimeout(r, CONTAINER_POLL_INTERVAL_MS));
  }
  throw new Error("Instagram is still processing the video — try publishing again in a few minutes");
}

/**
 * Publishes a single image or video (as a Reel) to Instagram via the
 * two-step Content Publishing API: create a media container, then publish
 * it, both with the linked Page's access token. Images are first converted
 * to a publicly hosted JPEG within Instagram's limits. Instagram has no text-only
 * post type, so this requires at least one media file.
 */
export async function postToInstagram(channelId: number, text: string, mediaUrls?: string[]) {
  if (!mediaUrls || mediaUrls.length === 0) {
    throw new Error("Instagram requires at least one image");
  }
  const { igUserId, pageAccessToken } = await getInstagramAccount(channelId);

  const isVideo = isVideoUrl(getPublicMediaUrl(mediaUrls[0]));

  const { id: creationId } = await graphPost<{ id: string }>(
    `/${igUserId}/media`,
    isVideo
      ? { media_type: "REELS", video_url: getPublicMediaUrl(mediaUrls[0]), caption: text, access_token: pageAccessToken }
      : { image_url: await prepareInstagramImage(mediaUrls[0]), caption: text, access_token: pageAccessToken },
    "Instagram media container"
  );

  if (isVideo) await waitForContainer(creationId, pageAccessToken);

  const { id } = await graphPost<{ id: string }>(
    `/${igUserId}/media_publish`,
    { creation_id: creationId, access_token: pageAccessToken },
    "Instagram publish"
  );

  // The post is live at this point — a failed permalink lookup only costs the link.
  const permalink = await graphGet<{ permalink?: string }>(
    `/${id}`,
    { fields: "permalink", access_token: pageAccessToken },
    "Instagram permalink lookup"
  ).then((r) => r.permalink).catch(() => undefined);

  return { id, permalink };
}
