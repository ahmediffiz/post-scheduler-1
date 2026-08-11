import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq, and, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

/** Recycle evergreen posts — create new scheduled copies of high-performing posts */
export async function GET() {
  const now = new Date();

  // Find evergreen posts that are due for recycling
  const evergreenPosts = await db
    .select()
    .from(posts)
    .where(
      and(
        eq(posts.isEvergreen, true),
        eq(posts.status, "published"),
      )
    );

  let recycled = 0;

  for (const post of evergreenPosts) {
    if (!post.evergreenInterval) continue;

    const lastRecycled = post.lastRecycledAt || post.publishedAt || post.createdAt;
    const daysSince = (now.getTime() - lastRecycled.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSince >= post.evergreenInterval) {
      // Create a new scheduled copy
      const nextSchedule = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

      await db.insert(posts).values({
        userId: post.userId,
        content: post.content,
        status: "scheduled",
        scheduledAt: nextSchedule,
        platforms: post.platforms,
        mediaUrls: post.mediaUrls,
        categoryId: post.categoryId,
        isEvergreen: false, // The copy is not evergreen itself
      });

      // Update last recycled time on original
      await db.update(posts).set({ lastRecycledAt: now }).where(eq(posts.id, post.id));
      recycled++;
    }
  }

  return NextResponse.json({ processed: evergreenPosts.length, recycled });
}
