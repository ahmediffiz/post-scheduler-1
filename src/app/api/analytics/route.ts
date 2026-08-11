import { db } from "@/db";
import { analyticsDaily, posts, channels } from "@/db/schema";
import { desc, eq, gte, lte, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const platform = req.nextUrl.searchParams.get("platform");

  // Build date filters — always scoped to the authenticated user
  const filters = [eq(analyticsDaily.userId, auth.userId)];
  if (from) filters.push(gte(analyticsDaily.date, new Date(from)));
  if (to) filters.push(lte(analyticsDaily.date, new Date(to)));
  if (platform) filters.push(eq(analyticsDaily.platform, platform));

  const analytics = await db
    .select()
    .from(analyticsDaily)
    .where(and(...filters))
    .orderBy(desc(analyticsDaily.date));

  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, auth.userId))
    .orderBy(desc(posts.impressions));
  const allChannels = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, auth.userId));

  const totalFollowers = allChannels.reduce((sum, c) => sum + c.followers, 0);
  const publishedPosts = allPosts.filter((p) => p.status === "published");
  const totalImpressions = publishedPosts.reduce((sum, p) => sum + p.impressions, 0);
  const totalLikes = publishedPosts.reduce((sum, p) => sum + p.likes, 0);
  const totalComments = publishedPosts.reduce((sum, p) => sum + p.comments, 0);
  const totalShares = publishedPosts.reduce((sum, p) => sum + p.shares, 0);
  const totalEngagement = totalLikes + totalComments + totalShares;
  const engagementRate = totalImpressions > 0 ? ((totalEngagement / totalImpressions) * 100) : 0;

  // Best performing posts (top 10)
  const topPosts = publishedPosts.slice(0, 10).map((p) => ({
    id: p.id,
    content: p.content.slice(0, 120),
    platforms: p.platforms,
    likes: p.likes,
    comments: p.comments,
    shares: p.shares,
    impressions: p.impressions,
    engagement: p.likes + p.comments + p.shares,
    engagementRate: p.impressions > 0 ? ((p.likes + p.comments + p.shares) / p.impressions * 100).toFixed(1) : "0",
    publishedAt: p.publishedAt?.toISOString() ?? null,
  }));

  // Follower growth — aggregate by date
  const followerGrowth = new Map<string, number>();
  for (const a of analytics) {
    const key = a.date.toISOString().split("T")[0];
    followerGrowth.set(key, (followerGrowth.get(key) || 0) + a.followers);
  }

  // Platform breakdown
  const platformBreakdown = new Map<string, { impressions: number; engagement: number; followers: number; clicks: number }>();
  for (const a of analytics) {
    const existing = platformBreakdown.get(a.platform) || { impressions: 0, engagement: 0, followers: 0, clicks: 0 };
    existing.impressions += a.impressions;
    existing.engagement += a.engagement;
    existing.followers += a.followers;
    existing.clicks += a.clicks;
    platformBreakdown.set(a.platform, existing);
  }

  // Daily trends
  const dailyTrends = new Map<string, { impressions: number; engagement: number; clicks: number; followers: number }>();
  for (const a of analytics) {
    const key = a.date.toISOString().split("T")[0];
    const existing = dailyTrends.get(key) || { impressions: 0, engagement: 0, clicks: 0, followers: 0 };
    existing.impressions += a.impressions;
    existing.engagement += a.engagement;
    existing.clicks += a.clicks;
    existing.followers += a.followers;
    dailyTrends.set(key, existing);
  }

  return NextResponse.json({
    dailyAnalytics: analytics.map((a) => ({ ...a, date: a.date.toISOString(), createdAt: a.createdAt.toISOString() })),
    summary: {
      totalFollowers,
      totalImpressions,
      totalEngagement,
      totalLikes,
      totalComments,
      totalShares,
      engagementRate: engagementRate.toFixed(2),
      publishedCount: publishedPosts.length,
      scheduledCount: allPosts.filter((p) => p.status === "scheduled").length,
      draftCount: allPosts.filter((p) => p.status === "draft").length,
      totalPosts: allPosts.length,
      connectedChannels: allChannels.filter((c) => c.connected).length,
    },
    topPosts,
    followerGrowth: Array.from(followerGrowth.entries()).map(([date, total]) => ({ date, total })).sort((a, b) => a.date.localeCompare(b.date)),
    platformBreakdown: Array.from(platformBreakdown.entries()).map(([platform, data]) => ({ platform, ...data })),
    dailyTrends: Array.from(dailyTrends.entries()).map(([date, data]) => ({ date, ...data })).sort((a, b) => a.date.localeCompare(b.date)),
  });
}
