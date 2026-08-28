import { db } from "@/db";
import { users, usageRecords, posts, channels } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { getPlanConfig, checkLimit } from "@/lib/plans";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const period = new Date().toISOString().slice(0, 7); // YYYY-MM

  const [user] = await db.select().from(users).where(eq(users.id, ownerId)).limit(1);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // Usage is computed live from the team's shared posts/channels — always
  // accurate, and doesn't need a separate cron to keep usageRecords in sync.
  const postCount = (await db.select({ id: posts.id }).from(posts).where(eq(posts.userId, ownerId))).length;
  const channelCount = (await db.select({ id: channels.id }).from(channels).where(eq(channels.userId, ownerId))).length;

  let [usage] = await db.select().from(usageRecords).where(and(eq(usageRecords.userId, ownerId), eq(usageRecords.period, period))).limit(1);
  if (!usage) {
    [usage] = await db.insert(usageRecords).values({ userId: ownerId, period, postsCount: postCount, channelsCount: channelCount }).returning();
  }

  const plan = getPlanConfig(user.plan);

  return NextResponse.json({
    period,
    plan: user.plan,
    usage: {
      posts: { used: postCount, ...checkLimit(user.plan, "postsPerMonth", postCount) },
      aiImages: { used: usage.aiImagesCount, ...checkLimit(user.plan, "aiImages", usage.aiImagesCount) },
      aiVideos: { used: usage.aiVideosCount, ...checkLimit(user.plan, "aiVideos", usage.aiVideosCount) },
      channels: { used: channelCount, ...checkLimit(user.plan, "channels", channelCount) },
      apiCalls: { used: usage.apiCallsCount },
    },
    planName: plan.name,
  });
}
