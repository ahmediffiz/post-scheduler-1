import { db } from "@/db";
import { posts, channels } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { getPlatformStates } from "@/lib/publish-results";
import { FAILED_POST_STATUSES, PUBLISHED_POST_STATUSES } from "@/lib/post-status";
import OverviewClient from "@/components/dashboard/OverviewClient";

export const dynamic = "force-dynamic";

const DAY_MS = 86400000;

function dateKey(d: Date): string {
  return d.toISOString().split("T")[0];
}

export default async function DashboardPage() {
  const user = await requireUser();
  const ownerId = await getAccountOwnerId(user.id);

  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, ownerId))
    .orderBy(desc(posts.createdAt));
  const allChannels = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, ownerId));

  const publishedPosts = allPosts.filter((p) => p.status === "published");

  const summary = {
    totalPosts: allPosts.length,
    publishedCount: publishedPosts.length,
    scheduledCount: allPosts.filter((p) => p.status === "scheduled").length,
    draftCount: allPosts.filter((p) => p.status === "draft").length,
    // Any post with a failed platform — partially failed posts included.
    failedCount: allPosts.filter((p) => FAILED_POST_STATUSES.includes(p.status)).length,
    partiallyFailedCount: allPosts.filter((p) => p.status === "partially_failed").length,
    connectedChannels: allChannels.filter((c) => c.connected).length,
    totalChannels: allChannels.length,
  };

  // Posting activity for the last 30 days — created / published / scheduled / failed per day.
  const to = new Date();
  const from = new Date(to.getTime() - 29 * DAY_MS);
  const buckets = new Map<string, { created: number; published: number; scheduled: number; failed: number }>();
  for (let i = 0; i < 30; i++) {
    buckets.set(dateKey(new Date(from.getTime() + i * DAY_MS)), { created: 0, published: 0, scheduled: 0, failed: 0 });
  }
  for (const p of allPosts) {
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

  // Only the recent-posts list shows per-platform status.
  const platformStates = await getPlatformStates(allPosts.slice(0, 5));

  const serializedPosts = allPosts.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms, mediaUrls: p.mediaUrls,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    platformStates: platformStates.get(p.id) ?? [],
  }));

  const serializedChannels = allChannels.map((c) => ({
    id: c.id, platform: c.platform, name: c.name, handle: c.handle,
    connected: c.connected, followers: c.followers,
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <OverviewClient
      summary={summary}
      posts={serializedPosts}
      channels={serializedChannels}
      postsOverTime={postsOverTime}
    />
  );
}
