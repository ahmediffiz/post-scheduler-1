import { db } from "@/db";
import { posts, channels, type PlatformOptions } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { triggerWebhooks } from "./webhooks";
import { postTweet } from "./twitter";
import { sendTelegramMessage } from "./telegram";
import { postToBluesky } from "./bluesky";
import { postToDiscord } from "./discord";
import { postToMastodon } from "./mastodon";
import { postToFacebook } from "./facebook";
import { postToInstagram } from "./instagram";
import { postToLinkedIn } from "./linkedin";
import { postToYoutube } from "./youtube";
import { postToTikTok } from "./tiktok";
import { postToPinterest } from "./pinterest";
import { postToReddit } from "./reddit";
import { postToThreads } from "./threads";
import { postToMedium } from "./medium";
import { metaChannelNeedsReconnect } from "./meta-graph";

/** Keeps only the known, well-typed fields of a client-supplied platformOptions body. */
export function parsePlatformOptions(input: unknown): PlatformOptions {
  const boardId = (input as PlatformOptions | null | undefined)?.pinterest?.boardId;
  return typeof boardId === "string" && boardId ? { pinterest: { boardId } } : {};
}

/**
 * Publishes to a single platform via its connected channel and returns the
 * platform's external post/record id when one is available. Throws on
 * failure — callers publish per-platform in a loop so one failure doesn't
 * block the rest.
 */
export async function publishToPlatform(
  platform: string,
  channelId: number,
  text: string,
  mediaUrls?: string[],
  options: PlatformOptions = {}
): Promise<string | undefined> {
  switch (platform) {
    case "twitter": {
      const result = await postTweet(channelId, text, mediaUrls);
      return result.data?.id;
    }
    case "telegram": {
      const result = await sendTelegramMessage(channelId, text);
      return String(result.message_id);
    }
    case "bluesky": {
      const result = await postToBluesky(channelId, text);
      return result.uri;
    }
    case "discord": {
      const result = await postToDiscord(channelId, text, mediaUrls);
      return result.id;
    }
    case "mastodon": {
      const result = await postToMastodon(channelId, text, mediaUrls);
      return result.id;
    }
    case "facebook": {
      const result = await postToFacebook(channelId, text, mediaUrls);
      return result.post_id || result.id;
    }
    case "instagram": {
      const result = await postToInstagram(channelId, text, mediaUrls);
      return result.id;
    }
    case "linkedin": {
      const result = await postToLinkedIn(channelId, text);
      return result.id;
    }
    case "youtube": {
      const result = await postToYoutube(channelId, text, mediaUrls);
      return result.id;
    }
    case "tiktok": {
      const result = await postToTikTok(channelId, text, mediaUrls);
      return result.publishId;
    }
    case "pinterest": {
      const result = await postToPinterest(channelId, text, mediaUrls, options.pinterest?.boardId);
      return result.id;
    }
    case "reddit": {
      const result = await postToReddit(channelId, text);
      return result.id;
    }
    case "threads": {
      const result = await postToThreads(channelId, text, mediaUrls);
      return result.id;
    }
    case "medium": {
      const result = await postToMedium(channelId, text);
      return result.id;
    }
    default:
      throw new Error(`${platform} integration is not available`);
  }
}

export type PlatformPublishResult = { success: boolean; externalId?: string; error?: string };

/**
 * Publishes an existing post row to each of its target platforms, updates
 * its status/publishedIds/publishError, and fires the post.published or
 * post.failed webhook. Shared by every path that actually publishes a post
 * — the dashboard's "Publish now"/"Retry", the cron scheduler, evergreen
 * automations, and the public v1 API — so they all behave and notify
 * identically instead of each re-implementing this loop.
 */
export async function publishPostRecord(
  postId: number
): Promise<{ published: boolean; results: Record<string, PlatformPublishResult> }> {
  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post) throw new Error("Post not found");

  const results: Record<string, PlatformPublishResult> = {};

  for (const platform of post.platforms) {
    try {
      const channelRows = await db
        .select()
        .from(channels)
        .where(
          and(
            eq(channels.platform, platform),
            eq(channels.connected, true),
            ...(post.userId ? [eq(channels.userId, post.userId)] : [])
          )
        );

      if (!channelRows.length) {
        results[platform] = { success: false, error: `No connected ${platform} account` };
        continue;
      }

      // Prefer a usable channel over a legacy Facebook/Instagram row still
      // missing its Page/IG ids; if only broken rows exist, publishing one
      // surfaces the specific reconnect message.
      const channel =
        channelRows.find((c) => !metaChannelNeedsReconnect(c.platform, c.metadata)) ?? channelRows[0];

      const externalId = await publishToPlatform(
        platform,
        channel.id,
        post.content,
        post.mediaUrls.length > 0 ? post.mediaUrls : undefined,
        post.platformOptions
      );
      results[platform] = { success: true, externalId };
    } catch (err) {
      results[platform] = { success: false, error: err instanceof Error ? err.message : "Unknown error" };
    }
  }

  // A post that fails on every platform is marked "failed" (not left
  // "scheduled" forever) so it's visible and retryable; a partial success
  // still counts as published.
  const anySucceeded = Object.values(results).some((r) => r.success);
  const failureMessages = Object.values(results).filter((r) => !r.success).map((r) => r.error).join("; ");

  const publishedIds: Record<string, string> = {};
  for (const [platform, result] of Object.entries(results)) {
    if (result.externalId) publishedIds[platform] = result.externalId;
  }

  const now = new Date();
  await db
    .update(posts)
    .set({
      status: anySucceeded ? "published" : "failed",
      publishedAt: anySucceeded ? now : post.publishedAt,
      publishedIds: { ...((post.publishedIds as Record<string, string>) || {}), ...publishedIds },
      publishError: failureMessages || null,
      updatedAt: now,
    })
    .where(eq(posts.id, postId));

  if (post.userId) {
    await triggerWebhooks(
      anySucceeded ? "post.published" : "post.failed",
      { id: post.id, content: post.content, status: anySucceeded ? "published" : "failed", platforms: post.platforms, results },
      post.userId
    ).catch(() => {});
  }

  return { published: anySucceeded, results };
}
