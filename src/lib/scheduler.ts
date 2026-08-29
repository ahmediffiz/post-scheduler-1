import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq, and, lte } from "drizzle-orm";
import { publishPostRecord } from "./publish";

/**
 * Process all scheduled posts that are due for publishing.
 * Called by the /api/cron/publish endpoint.
 */
export async function processScheduledPosts() {
  const now = new Date();

  const duePosts = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.status, "scheduled"), lte(posts.scheduledAt, now)));

  const results: Array<{
    postId: number;
    success: boolean;
    platforms: Record<string, { success: boolean; error?: string }>;
  }> = [];

  for (const { id: postId } of duePosts) {
    const { published, results: platformResults } = await publishPostRecord(postId);
    results.push({ postId, success: published, platforms: platformResults });
  }

  return { processed: results.length, results };
}
