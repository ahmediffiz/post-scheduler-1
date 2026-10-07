import { db } from "@/db";
import { reports, posts, channels } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { getPlatformStates } from "@/lib/publish-results";
import { FAILED_POST_STATUSES } from "@/lib/post-status";

/** GET — List saved reports for the current user */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(reports)
    .where(eq(reports.userId, auth.userId))
    .orderBy(desc(reports.createdAt))
    .limit(20);
  const serialized = all.map((r) => ({
    ...r,
    dateFrom: r.dateFrom.toISOString(),
    dateTo: r.dateTo.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
  return NextResponse.json(serialized);
}

/** POST — Generate (and optionally save) a posting-activity report from our own posts data */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { name, type, from, to, platforms } = await req.json();
  if (!from || !to) return NextResponse.json({ error: "Date range required" }, { status: 400 });

  const dateFrom = new Date(from);
  const dateTo = new Date(to);

  const ownerId = await getAccountOwnerId(auth.userId);
  const allPosts = await db.select().from(posts).where(eq(posts.userId, ownerId));
  const allChannels = await db.select().from(channels).where(eq(channels.userId, ownerId));

  const inRange = allPosts.filter((p) => p.createdAt >= dateFrom && p.createdAt <= dateTo);
  const published = inRange.filter((p) => p.status === "published");

  // Split per platform by that platform's own outcome.
  const platformStates = await getPlatformStates(inRange);
  const byPlatform: Record<string, { total: number; published: number; scheduled: number; failed: number }> = {};
  for (const p of inRange) {
    for (const state of platformStates.get(p.id) ?? []) {
      const platform = state.platform;
      const outcome = state.status === "pending" ? p.status : state.status;
      if (!byPlatform[platform]) byPlatform[platform] = { total: 0, published: 0, scheduled: 0, failed: 0 };
      byPlatform[platform].total += 1;
      if (outcome === "published") byPlatform[platform].published += 1;
      else if (outcome === "scheduled") byPlatform[platform].scheduled += 1;
      else if (outcome === "failed") byPlatform[platform].failed += 1;
    }
  }

  const daily = new Map<string, { created: number; published: number; failed: number }>();
  for (const p of inRange) {
    const key = p.createdAt.toISOString().split("T")[0];
    const e = daily.get(key) || { created: 0, published: 0, failed: 0 };
    e.created += 1;
    if (p.status === "published") e.published += 1;
    if (FAILED_POST_STATUSES.includes(p.status)) e.failed += 1;
    daily.set(key, e);
  }

  const reportData = {
    period: { from, to },
    summary: {
      totalPosts: inRange.length,
      publishedCount: published.length,
      scheduledCount: inRange.filter((p) => p.status === "scheduled").length,
      failedCount: inRange.filter((p) => FAILED_POST_STATUSES.includes(p.status)).length,
      draftCount: inRange.filter((p) => p.status === "draft").length,
      connectedChannels: allChannels.filter((c) => c.connected).length,
    },
    byPlatform,
    dailyTrends: Array.from(daily.entries()).map(([date, d]) => ({ date, ...d })).sort((a, b) => a.date.localeCompare(b.date)),
  };

  if (type === "csv") {
    let csv = "Date,PostsCreated,Published,Failed\n";
    for (const row of reportData.dailyTrends) {
      csv += `${row.date},${row.created},${row.published},${row.failed}\n`;
    }
    return new NextResponse(csv, {
      headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="report-${from}-${to}.csv"` },
    });
  }

  const [saved] = await db.insert(reports).values({
    userId: auth.userId,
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
