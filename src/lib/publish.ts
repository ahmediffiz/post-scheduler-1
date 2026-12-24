import { db } from "@/db";
import { posts, channels, publishResults, type PlatformOptions } from "@/db/schema";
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
import { PLATFORM_LIMITS, getPlatformRetiredReason } from "./platforms";
import { getMediaBlocker } from "./media-limits";
import { derivePostStatus, type PostPublishStatus } from "./post-status";
import { getLatestPublishResults } from "./publish-results";

/** Keeps only the known, well-typed fields of a client-supplied platformOptions body. */
export function parsePlatformOptions(input: unknown): PlatformOptions {
  const boardId = (input as PlatformOptions | null | undefined)?.pinterest?.boardId;
  return typeof boardId === "string" && boardId ? { pinterest: { boardId } } : {};
}

/**
 * Publishes to a single platform via its connected channel and returns the
 * platform's external post/record id (and a link, where we can build one). Throws on
 * failure — callers publish per-platform in a loop so one failure doesn't
 * block the rest.
 */
export async function publishToPlatform(
  platform: string,
  channelId: number,
  text: string,
  mediaUrls?: string[],
  options: PlatformOptions = {}
): Promise<{ externalId?: string; externalUrl?: string }> {
  const retired = getPlatformRetiredReason(platform);
  if (retired) throw new Error(retired);

  // Catch attachment/platform mismatches before spending an API call, so the
  // per-platform result explains what to change rather than echoing a raw
  // provider error.
  const blocker = getMediaBlocker(mediaUrls ?? [], platform);
  if (blocker) throw new Error(blocker);

  switch (platform) {
    case "twitter": {
      const result = await postTweet(channelId, text, mediaUrls);
      return { externalId: result.data?.id };
    }
    case "telegram": {
      const result = await sendTelegramMessage(channelId, text);
      return { externalId: String(result.message_id) };
    }
    case "bluesky": {
      const result = await postToBluesky(channelId, text);
      return { externalId: result.uri };
    }
    case "discord": {
      const result = await postToDiscord(channelId, text, mediaUrls);
      return { externalId: result.id };
    }
    case "mastodon": {
      const result = await postToMastodon(channelId, text, mediaUrls);
      return { externalId: result.id };
    }
    case "facebook": {
      const result = await postToFacebook(channelId, text, mediaUrls);
      const externalId = result.post_id || result.id;
      return { externalId, externalUrl: `https://www.facebook.com/${externalId}` };
    }
    case "instagram": {
      const result = await postToInstagram(channelId, text, mediaUrls);
      return { externalId: result.id, externalUrl: result.permalink };
    }
    case "linkedin": {
      const result = await postToLinkedIn(channelId, text);
      return { externalId: result.id };
    }
    case "youtube": {
      const result = await postToYoutube(channelId, text, mediaUrls);
      return { externalId: result.id };
    }
    case "tiktok": {
      const result = await postToTikTok(channelId, text, mediaUrls);
      return { externalId: result.publishId };
    }
    case "pinterest": {
      const result = await postToPinterest(channelId, text, mediaUrls, options.pinterest?.boardId);
      return { externalId: result.id };
    }
    case "reddit": {
      const result = await postToReddit(channelId, text);
      return { externalId: result.id };
    }
    case "threads": {
      const result = await postToThreads(channelId, text, mediaUrls);
      return { externalId: result.id };
    }
    case "medium": {
      const result = await postToMedium(channelId, text);
      return { externalId: result.id };
    }
    default:
      throw new Error(`${platform} integration is not available`);
  }
}

export type PlatformPublishResult = { success: boolean; externalId?: string; externalUrl?: string; error?: string };

/**
 * Strips anything credential-like from a platform error before it's stored
 * or shown: URL query strings, token/secret params, bearer tokens, and raw
 * Meta access tokens.
 */
export function sanitizePublishError(message: string): string {
  return message
    .replace(/(https?:\/\/[^\s?"'<>]+)\?[^\s"'<>]*/gi, "$1")
    .replace(/\b(access_token|client_secret|refresh_token|token|key|signature|sig)=([^&\s"']+)/gi, "$1=[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [redacted]")
    .replace(/\bEAA[A-Za-z0-9]{20,}/g, "[redacted]")
    .slice(0, 1000);
}

/**
 * Publishes an existing post row to its target platforms, records one
 * publish_results row per platform attempted, derives the post's status
 * from each platform's latest result (published / partially_failed /
 * failed), and fires the post.published or post.failed webhook. Shared by
 * every path that actually publishes a post — the dashboard's "Publish
 * now"/"Retry", the cron scheduler, evergreen automations, and the public
 * v1 API — so they all behave and notify identically.
 *
 * Platforms that already published successfully are never re-posted, so a
 * retry (of the whole post, or of `platforms` only) only re-attempts the
 * ones that failed or haven't been tried.
 */
export async function publishPostRecord(
  postId: number,
  { platforms: requested }: { platforms?: string[] } = {}
): Promise<{ published: boolean; status: PostPublishStatus; results: Record<string, PlatformPublishResult> }> {
  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post) throw new Error("Post not found");

  const previous = (await getLatestPublishResults([postId])).get(postId) ?? {};
  const legacyIds = (post.publishedIds as Record<string, string>) || {};
  const alreadyPublished = (platform: string) =>
    previous[platform]?.status === "published" || (!previous[platform] && !!legacyIds[platform]);

  const targets = (requested ?? post.platforms).filter(
    (p) => post.platforms.includes(p) && !alreadyPublished(p)
  );

  const results: Record<string, PlatformPublishResult> = {};

  for (const platform of targets) {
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

      const { externalId, externalUrl } = await publishToPlatform(
        platform,
        channel.id,
        post.content,
        post.mediaUrls.length > 0 ? post.mediaUrls : undefined,
        post.platformOptions
      );
      results[platform] = { success: true, externalId, externalUrl };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      results[platform] = { success: false, error: sanitizePublishError(message) };
    }
  }

  const now = new Date();
  if (targets.length) {
    await db.insert(publishResults).values(
      targets.map((platform) => ({
        postId,
        platform,
        status: results[platform].success ? "published" : "failed",
        error: results[platform].error ?? null,
        externalId: results[platform].externalId ?? null,
        externalUrl: results[platform].externalUrl ?? null,
        attemptedAt: now,
      }))
    );
  }

  // Each platform's current state: this attempt's result, else its last
  // recorded result, else (posts published before results were recorded)
  // whether it has a published id.
  const succeeded = (platform: string) =>
    results[platform] ? results[platform].success : alreadyPublished(platform);
  const succeededCount = post.platforms.filter(succeeded).length;
  const status = derivePostStatus(succeededCount, post.platforms.length);
  const anySucceeded = succeededCount > 0;

  const failureMessages = post.platforms
    .filter((p) => !succeeded(p))
    .map((p) => {
      const error = results[p]?.error ?? previous[p]?.error;
      return `${PLATFORM_LIMITS[p]?.label || p}: ${error || "Failed"}`;
    })
    .join("; ");

  const publishedIds: Record<string, string> = {};
  for (const [platform, result] of Object.entries(results)) {
    if (result.externalId) publishedIds[platform] = result.externalId;
  }

  await db
    .update(posts)
    .set({
      status,
      publishedAt: anySucceeded ? post.publishedAt ?? now : post.publishedAt,
      publishedIds: { ...legacyIds, ...publishedIds },
      publishError: failureMessages || null,
      updatedAt: now,
    })
    .where(eq(posts.id, postId));

  if (post.userId && targets.length) {
    await triggerWebhooks(
      anySucceeded ? "post.published" : "post.failed",
      { id: post.id, content: post.content, status, platforms: post.platforms, results },
      post.userId
    ).catch(() => {});
  }

  return { published: anySucceeded, status, results };
}
