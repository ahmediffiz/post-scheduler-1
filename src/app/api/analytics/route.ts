import { db } from "@/db";
import { posts, channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { getPlatformStates } from "@/lib/publish-results";
import { FAILED_POST_STATUSES, PUBLISHED_POST_STATUSES } from "@/lib/post-status";

const DAY_MS = 86400000;

function dateKey(d: Date): string {
  return d.toISOString().split("T")[0];
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");
  const platformFilter = req.nextUrl.searchParams.get("platform");

  const to = toParam ? new Date(toParam) : new Date();
  const from = fromParam ? new Date(fromParam) : new Date(to.getTime() - 30 * DAY_MS);

  const ownerId = await getAccountOwnerId(auth.userId);
  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, ownerId));
  const allChannels = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, ownerId));

  const filteredPosts = platformFilter
    ? allPosts.filter((p) => p.platforms.includes(platformFilter))
    : allPosts;

  // Posts whose relevant date (createdAt) falls inside the selected range —
  // this is what the range/platform pickers in the UI actually control.
  const inRange = filteredPosts.filter(
    (p) => p.createdAt >= from && p.createdAt <= to
  );

  const summary = {
    totalPosts: inRange.length,
    publishedCount: inRange.filter((p) => p.status === "published").length,
    scheduledCount: inRange.filter((p) => p.status === "scheduled").length,
    draftCount: inRange.filter((p) => p.status === "draft").length,
    // Any post with a failed platform — partially failed posts included.
    failedCount: inRange.filter((p) => FAILED_POST_STATUSES.includes(p.status)).length,
    connectedChannels: allChannels.filter((c) => c.connected).length,
    totalChannels: allChannels.length,
  };

  // Platform breakdown — count each platform a post targets, split by that
  // platform's own outcome (so a post that failed only on Instagram counts
  // as published for Facebook and failed for Instagram).
  const platformStates = await getPlatformStates(inRange);
  const platformMap = new Map<
    string,
    { total: number; published: number; scheduled: number; failed: number; draft: number }
  >();
  for (const p of inRange) {
    for (const state of platformStates.get(p.id) ?? []) {
      const platform = state.platform;
      const outcome = state.status === "pending" ? p.status : state.status;
      const entry = platformMap.get(platform) || { total: 0, published: 0, scheduled: 0, failed: 0, draft: 0 };
      entry.total += 1;
      if (outcome === "published") entry.published += 1;
      else if (outcome === "scheduled") entry.scheduled += 1;
      else if (outcome === "failed") entry.failed += 1;
      else if (outcome === "draft") entry.draft += 1;
      platformMap.set(platform, entry);
    }
  }

  // Posting activity over time — bucket by day for every day in [from, to],
  // capped so a huge custom range can't blow up the response.
  const dayCount = Math.min(Math.max(Math.ceil((to.getTime() - from.getTime()) / DAY_MS) + 1, 1), 366);
  const buckets = new Map<string, { created: number; published: number; scheduled: number; failed: number }>();
  for (let i = 0; i < dayCount; i++) {
    const key = dateKey(new Date(from.getTime() + i * DAY_MS));
    buckets.set(key, { created: 0, published: 0, scheduled: 0, failed: 0 });
  }
  for (const p of filteredPosts) {
    const createdKey = dateKey(p.createdAt);
    if (buckets.has(createdKey)) buckets.get(createdKey)!.created += 1;

    if (PUBLISHED_POST_STATUSES.includes(p.status) && p.publishedAt) {
      const key = dateKey(p.publishedAt);
      if (buckets.has(key)) buckets.get(key)!.published += 1;
    }
    if (p.status === "scheduled" && p.scheduledAt) {
      const key = dateKey(p.scheduledAt);
      if (buckets.has(key)) buckets.get(key)!.scheduled += 1;
    }
    if (FAILED_POST_STATUSES.includes(p.status)) {
      const key = dateKey(p.updatedAt);
      if (buckets.has(key)) buckets.get(key)!.failed += 1;
    }
  }

  const postsOverTime = Array.from(buckets.entries())
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const recentPosts = [...filteredPosts]
    .sort((a, b) => {
      const aDate = a.publishedAt || a.scheduledAt || a.createdAt;
      const bDate = b.publishedAt || b.scheduledAt || b.createdAt;
      return bDate.getTime() - aDate.getTime();
    })
    .slice(0, 10)
    .map((p) => ({
      id: p.id,
      content: p.content.slice(0, 140),
      platforms: p.platforms,
      status: p.status,
      scheduledAt: p.scheduledAt?.toISOString() ?? null,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
    }));

  return NextResponse.json({
    summary,
    platformBreakdown: Array.from(platformMap.entries()).map(([platform, data]) => ({ platform, ...data })),
    postsOverTime,
    recentPosts,
  });
}
