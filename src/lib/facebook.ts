import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPublicMediaUrl } from "./media";
import { graphPost, NO_FACEBOOK_PAGE_MESSAGE } from "./meta-graph";
import { decryptSecret } from "./crypto";

async function getFacebookPage(channelId: number) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const pageId = channel?.metadata?.pageId;
  const pageAccessToken = channel?.metadata?.pageAccessToken;
  if (!pageId || !pageAccessToken) {
    throw new Error(NO_FACEBOOK_PAGE_MESSAGE);
  }
  // Page tokens are stored encrypted; Graph needs the plaintext.
  return { pageId, pageAccessToken: decryptSecret(pageAccessToken) };
}

/**
 * Posts to the linked Facebook Page as the Page, using the stored Page
 * access token — a photo post if media is attached, otherwise a feed post.
 */
export async function postToFacebook(channelId: number, text: string, mediaUrls?: string[]) {
  const { pageId, pageAccessToken } = await getFacebookPage(channelId);

  if (mediaUrls && mediaUrls.length > 0) {
    return graphPost<{ id: string; post_id?: string }>(
      `/${pageId}/photos`,
      { url: getPublicMediaUrl(mediaUrls[0]), caption: text, access_token: pageAccessToken },
      "Facebook photo post"
    );
  }

  return graphPost<{ id: string; post_id?: string }>(
    `/${pageId}/feed`,
    { message: text, access_token: pageAccessToken },
    "Facebook post"
  );
}
