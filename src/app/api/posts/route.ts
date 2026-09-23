import { db } from "@/db";
import { posts, users } from "@/db/schema";
import { parsePlatformOptions } from "@/lib/publish";
import { desc, eq, and, gte } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { parseScheduledAt } from "@/lib/timezone";
import { getUserTimeZone } from "@/lib/user-timezone";
import { getTeamContext } from "@/lib/team";
import { assertWithinLimit, PlanLimitError } from "@/lib/plans";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { ownerId } = await getTeamContext(auth.userId);
  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, ownerId))
    .orderBy(desc(posts.createdAt));
  return NextResponse.json(allPosts);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { ownerId } = await getTeamContext(auth.userId);
  const [owner] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, ownerId)).limit(1);

  try {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    const postsThisMonth = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.userId, ownerId), gte(posts.createdAt, startOfMonth)));
    assertWithinLimit(owner?.plan || "starter", "postsPerMonth", postsThisMonth.length, "posts this month");
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    throw err;
  }

  const body = await req.json();
  let scheduledAt: Date | null = null;
  if (body.scheduledAt) {
    scheduledAt = parseScheduledAt(body.scheduledAt, await getUserTimeZone(auth.userId));
    if (!scheduledAt) return NextResponse.json({ error: "Invalid scheduledAt. Use an ISO 8601 date-time." }, { status: 400 });
  }
  const newPost = await db
    .insert(posts)
    .values({
      userId: ownerId,
      lastEditedBy: auth.userId,
      content: body.content,
      status: body.status || "draft",
      scheduledAt,
      platforms: body.platforms || [],
      mediaUrls: body.mediaUrls || [],
      platformOptions: parsePlatformOptions(body.platformOptions),
    })
    .returning();
  return NextResponse.json(newPost[0], { status: 201 });
}
