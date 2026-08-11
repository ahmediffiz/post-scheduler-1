import { db } from "@/db";
import { users, usageRecords, posts, channels } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getPlanConfig, checkLimit } from "@/lib/plans";

export async function GET(req: NextRequest) {
  const userId = parseInt(req.nextUrl.searchParams.get("userId") || "1");
  const period = new Date().toISOString().slice(0, 7); // YYYY-MM

  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // Get or create usage record
  let [usage] = await db.select().from(usageRecords).where(and(eq(usageRecords.userId, userId), eq(usageRecords.period, period))).limit(1);

  if (!usage) {
    // Count actual usage from DB
    const postCount = (await db.select().from(posts).where(eq(posts.userId, userId))).length;
    const channelCount = (await db.select().from(channels).where(eq(channels.userId, userId))).length;

    [usage] = await db.insert(usageRecords).values({
      userId, period, postsCount: postCount, channelsCount: channelCount,
    }).returning();
  }

  const plan = getPlanConfig(user.plan);

  return NextResponse.json({
    period,
    plan: user.plan,
    usage: {
      posts: { used: usage.postsCount, ...checkLimit(user.plan, "postsPerMonth", usage.postsCount) },
      aiImages: { used: usage.aiImagesCount, ...checkLimit(user.plan, "aiImages", usage.aiImagesCount) },
      aiVideos: { used: usage.aiVideosCount, ...checkLimit(user.plan, "aiVideos", usage.aiVideosCount) },
      channels: { used: usage.channelsCount, ...checkLimit(user.plan, "channels", usage.channelsCount) },
      apiCalls: { used: usage.apiCallsCount },
    },
  });
}
