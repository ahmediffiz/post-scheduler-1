import { db } from "@/db";
import { posts, channels } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { postTweet } from "@/lib/twitter";
import { sendTelegramMessage } from "@/lib/telegram";
import { postToBluesky } from "@/lib/bluesky";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const postId = parseInt(id);

  // Get the post
  const postRows = await db
    .select()
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);

  if (!postRows.length) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const post = postRows[0];
  const results: Record<string, { success: boolean; tweetId?: string; error?: string }> = {};

  // Publish to each selected platform
  for (const platform of post.platforms) {
    if (platform === "twitter") {
      try {
        // Find connected Twitter channel for this user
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
          results.twitter = {
            success: false,
            error: "No connected Twitter account",
          };
          continue;
        }

        const tweetResult = await postTweet(channelRows[0].id, post.content);
        results.twitter = {
          success: true,
          tweetId: tweetResult.data?.id,
        };
      } catch (err) {
        results.twitter = {
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        };
      }
    } else if (platform === "telegram" || platform === "bluesky") {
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
          )
          .limit(1);

        if (!channelRows.length) {
          results[platform] = {
            success: false,
            error: `No connected ${platform} account`,
          };
          continue;
        }

        if (platform === "telegram") {
          const msg = await sendTelegramMessage(channelRows[0].id, post.content);
          results.telegram = { success: true, tweetId: String(msg.message_id) };
        } else {
          const record = await postToBluesky(channelRows[0].id, post.content);
          results.bluesky = { success: true, tweetId: record.uri };
        }
      } catch (err) {
        results[platform] = {
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        };
      }
    } else {
      // Other platforms — mark as pending integration
      results[platform] = {
        success: false,
        error: `${platform} integration coming soon`,
      };
    }
  }

  // Update post status
  const allSucceeded = Object.values(results).every((r) => r.success);
  const anySucceeded = Object.values(results).some((r) => r.success);

  const publishedIds: Record<string, string> = {};
  for (const [platform, result] of Object.entries(results)) {
    if (result.tweetId) publishedIds[platform] = result.tweetId;
  }

  await db
    .update(posts)
    .set({
      status: anySucceeded ? "published" : post.status,
      publishedAt: anySucceeded ? new Date() : post.publishedAt,
      publishedIds: { ...((post.publishedIds as Record<string, string>) || {}), ...publishedIds },
      updatedAt: new Date(),
    })
    .where(eq(posts.id, postId));

  return NextResponse.json({
    published: anySucceeded,
    results,
  });
}
