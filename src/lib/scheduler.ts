import { db } from "@/db";
import { posts, channels } from "@/db/schema";
import { eq, and, lte } from "drizzle-orm";
import { postTweet } from "./twitter";

/**
 * Process all scheduled posts that are due for publishing.
 * Called by the /api/cron/publish endpoint.
 */
export async function processScheduledPosts() {
  const now = new Date();

  // Find all posts that are scheduled and due
  const duePosts = await db
    .select()
    .from(posts)
    .where(and(eq(posts.status, "scheduled"), lte(posts.scheduledAt, now)));

  const results: Array<{
    postId: number;
    success: boolean;
    platforms: Record<string, { success: boolean; error?: string }>;
  }> = [];

  for (const post of duePosts) {
    const platformResults: Record<string, { success: boolean; error?: string }> = {};
    let anySuccess = false;

    for (const platform of post.platforms) {
      if (platform === "twitter") {
        try {
          const channelRows = await db
            .select()
            .from(channels)
            .where(
              and(
                eq(channels.platform, "twitter"),
                eq(channels.connected, true),
                ...(post.userId ? [eq(channels.userId, post.userId)] : [])
              )
            )
            .limit(1);

          if (!channelRows.length) {
            platformResults.twitter = { success: false, error: "No connected Twitter account" };
            continue;
          }

          const tweetResult = await postTweet(
            channelRows[0].id,
            post.content,
            post.mediaUrls.length > 0 ? post.mediaUrls : undefined
          );

          platformResults.twitter = { success: true };
          anySuccess = true;

          // Store the tweet ID
          const publishedIds = (post.publishedIds as Record<string, string>) || {};
          publishedIds.twitter = tweetResult.data?.id;
          await db.update(posts).set({
            publishedIds,
          }).where(eq(posts.id, post.id));
        } catch (err) {
          platformResults.twitter = {
            success: false,
            error: err instanceof Error ? err.message : "Unknown error",
          };
        }
      } else {
        platformResults[platform] = { success: false, error: "Integration pending" };
      }
    }

    // Update post status
    await db
      .update(posts)
      .set({
        status: anySuccess ? "published" : "failed",
        publishedAt: anySuccess ? now : null,
        publishError: anySuccess
          ? null
          : Object.values(platformResults)
              .filter((r) => !r.success)
              .map((r) => r.error)
              .join("; "),
        updatedAt: now,
      })
      .where(eq(posts.id, post.id));

    results.push({ postId: post.id, success: anySuccess, platforms: platformResults });
  }

  return { processed: results.length, results };
}
