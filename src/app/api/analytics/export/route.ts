import { db } from "@/db";
import { reports, analyticsDaily, posts, channels } from "@/db/schema";
import { desc, gte, lte, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/** GET — List saved reports */
export async function GET() {
  const all = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(20);
  const serialized = all.map((r) => ({
    ...r,
    dateFrom: r.dateFrom.toISOString(),
    dateTo: r.dateTo.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
  return NextResponse.json(serialized);
}

/** POST — Generate and save a report */
export async function POST(req: NextRequest) {
  const { name, type, from, to, platforms } = await req.json();
  if (!from || !to) return NextResponse.json({ error: "Date range required" }, { status: 400 });

  const dateFrom = new Date(from);
  const dateTo = new Date(to);

  // Fetch analytics data for the range
  const analytics = await db.select().from(analyticsDaily)
    .where(and(gte(analyticsDaily.date, dateFrom), lte(analyticsDaily.date, dateTo)));

  const allPosts = await db.select().from(posts);
  const allChannels = await db.select().from(channels);
  const published = allPosts.filter((p) => p.status === "published");

  // Aggregate
  const totalImpressions = analytics.reduce((s, a) => s + a.impressions, 0);
  const totalEngagement = analytics.reduce((s, a) => s + a.engagement, 0);
  const totalClicks = analytics.reduce((s, a) => s + a.clicks, 0);
  const totalFollowers = allChannels.reduce((s, c) => s + c.followers, 0);

  // Per-platform breakdown
  const byPlatform: Record<string, { impressions: number; engagement: number; clicks: number }> = {};
  for (const a of analytics) {
    if (!byPlatform[a.platform]) byPlatform[a.platform] = { impressions: 0, engagement: 0, clicks: 0 };
    byPlatform[a.platform].impressions += a.impressions;
    byPlatform[a.platform].engagement += a.engagement;
    byPlatform[a.platform].clicks += a.clicks;
  }

  // Top posts in range
  const topPosts = published
    .filter((p) => p.publishedAt && p.publishedAt >= dateFrom && p.publishedAt <= dateTo)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 10)
    .map((p) => ({
      content: p.content.slice(0, 100),
      impressions: p.impressions,
      engagement: p.likes + p.comments + p.shares,
    }));

  // Daily data
  const daily = new Map<string, { impressions: number; engagement: number }>();
  for (const a of analytics) {
    const key = a.date.toISOString().split("T")[0];
    const e = daily.get(key) || { impressions: 0, engagement: 0 };
    e.impressions += a.impressions;
    e.engagement += a.engagement;
    daily.set(key, e);
  }

  const reportData = {
    period: { from: from, to: to },
    summary: { totalImpressions, totalEngagement, totalClicks, totalFollowers, engagementRate: totalImpressions > 0 ? ((totalEngagement / totalImpressions) * 100).toFixed(2) : "0", postsPublished: topPosts.length },
    byPlatform,
    topPosts,
    dailyTrends: Array.from(daily.entries()).map(([date, d]) => ({ date, ...d })).sort((a, b) => a.date.localeCompare(b.date)),
  };

  if (type === "csv") {
    // Generate CSV
    let csv = "Date,Impressions,Engagement,Clicks\n";
    for (const a of analytics) {
      csv += `${a.date.toISOString().split("T")[0]},${a.impressions},${a.engagement},${a.clicks}\n`;
    }
    return new NextResponse(csv, {
      headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="report-${from}-${to}.csv"` },
    });
  }

  // Save report to DB
  const [saved] = await db.insert(reports).values({
    name: name || `Report ${dateFrom.toLocaleDateString()} - ${dateTo.toLocaleDateString()}`,
    type: type || "json",
    dateFrom,
    dateTo,
    platforms: platforms || [],
    data: reportData,
  }).returning();

  return NextResponse.json({
    id: saved.id,
    ...reportData,
  });
}
