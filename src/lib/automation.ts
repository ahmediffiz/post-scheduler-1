import { db } from "@/db";
import { automations, posts } from "@/db/schema";
import { eq, and, lte } from "drizzle-orm";
import { publishPostRecord } from "./publish";

const DAY_MS = 86400000;

/**
 * Evergreen recycling — republish a source post's content to the automation
 * rule's selected platforms on a repeating interval. Called by
 * /api/cron/publish alongside processScheduledPosts() so both regular
 * scheduled posts and recurring automations get processed on the same tick.
 */
export async function processAutomations() {
  const now = new Date();

  const due = await db
    .select()
    .from(automations)
    .where(and(eq(automations.enabled, true), lte(automations.nextRunAt, now)));

  const results: Array<{ automationId: number; newPostId: number | null; success: boolean }> = [];

  for (const rule of due) {
    const [source] = await db.select().from(posts).where(eq(posts.id, rule.postId)).limit(1);

    let newPostId: number | null = null;
    let success = false;

    if (source) {
      const [copy] = await db
        .insert(posts)
        .values({
          userId: rule.userId,
          content: source.content,
          status: "draft",
          platforms: rule.platforms,
          mediaUrls: source.mediaUrls,
          platformOptions: source.platformOptions,
          categoryId: source.categoryId,
        })
        .returning();
      newPostId = copy.id;

      try {
        const { published } = await publishPostRecord(copy.id);
        success = published;
      } catch {
        success = false;
      }
    }

    await db
      .update(automations)
      .set({ lastRunAt: now, nextRunAt: new Date(now.getTime() + rule.intervalDays * DAY_MS) })
      .where(eq(automations.id, rule.id));

    results.push({ automationId: rule.id, newPostId, success });
  }

  return { processed: results.length, results };
}
