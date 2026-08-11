import { db } from "@/db";
import { posts, channels, analyticsDaily } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import OverviewClient from "@/components/dashboard/OverviewClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();

  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, user.id))
    .orderBy(desc(posts.createdAt));
  const allChannels = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, user.id));
  const analytics = await db
    .select()
    .from(analyticsDaily)
    .where(eq(analyticsDaily.userId, user.id))
    .orderBy(desc(analyticsDaily.date));

  const totalFollowers = allChannels.reduce((sum, c) => sum + c.followers, 0);
  const publishedPosts = allPosts.filter((p) => p.status === "published");
  const totalImpressions = publishedPosts.reduce((sum, p) => sum + p.impressions, 0);
  const totalEngagement = publishedPosts.reduce((sum, p) => sum + p.likes + p.comments + p.shares, 0);

  const summary = {
    totalFollowers,
    totalImpressions,
    totalEngagement,
    publishedCount: publishedPosts.length,
    scheduledCount: allPosts.filter((p) => p.status === "scheduled").length,
    draftCount: allPosts.filter((p) => p.status === "draft").length,
    totalPosts: allPosts.length,
    connectedChannels: allChannels.filter((c) => c.connected).length,
  };

  const serializedPosts = allPosts.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms, mediaUrls: p.mediaUrls,
    likes: p.likes, comments: p.comments, shares: p.shares, impressions: p.impressions,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  const serializedChannels = allChannels.map((c) => ({
    id: c.id, platform: c.platform, name: c.name, handle: c.handle,
    connected: c.connected, followers: c.followers,
    createdAt: c.createdAt.toISOString(),
  }));

  const serializedAnalytics = analytics.map((a) => ({
    id: a.id, platform: a.platform,
    followers: a.followers, impressions: a.impressions,
    engagement: a.engagement, clicks: a.clicks,
    date: a.date.toISOString(),
    createdAt: a.createdAt.toISOString(),
  }));

  return (
    <OverviewClient
      summary={summary}
      posts={serializedPosts}
      channels={serializedChannels}
      analytics={serializedAnalytics}
    />
  );
}
