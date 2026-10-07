import { db } from "@/db";
import { automations, posts } from "@/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

const VALID_INTERVALS = [7, 14, 30];

/** List evergreen automation rules for the account, newest first, with a snippet of the source post. */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const rows = await db
    .select({
      id: automations.id,
      postId: automations.postId,
      postContent: posts.content,
      platforms: automations.platforms,
      intervalDays: automations.intervalDays,
      enabled: automations.enabled,
      lastRunAt: automations.lastRunAt,
      nextRunAt: automations.nextRunAt,
      createdAt: automations.createdAt,
    })
    .from(automations)
    .innerJoin(posts, eq(automations.postId, posts.id))
    .where(eq(automations.userId, ownerId))
    .orderBy(desc(automations.createdAt));

  return NextResponse.json(
    rows.map((r) => ({
      ...r,
      lastRunAt: r.lastRunAt?.toISOString() ?? null,
      nextRunAt: r.nextRunAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    }))
  );
}

/** Create an evergreen recycling rule for an existing published post. */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const body = await req.json();
  const postId = parseInt(body.postId);
  const intervalDays = parseInt(body.intervalDays);
  const platforms: string[] = Array.isArray(body.platforms) ? body.platforms : [];

  if (!postId || !VALID_INTERVALS.includes(intervalDays)) {
    return NextResponse.json({ error: "postId and a valid intervalDays (7, 14, or 30) are required" }, { status: 400 });
  }
  if (platforms.length === 0) {
    return NextResponse.json({ error: "Select at least one channel" }, { status: 400 });
  }

  const [source] = await db
    .select({ id: posts.id, status: posts.status })
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, ownerId)))
    .limit(1);
  if (!source) return NextResponse.json({ error: "Post not found" }, { status: 404 });
  if (source.status !== "published" && source.status !== "partially_failed") {
    return NextResponse.json({ error: "Only published posts can be recycled" }, { status: 400 });
  }

  const nextRunAt = new Date(Date.now() + intervalDays * 86400000);

  const [rule] = await db
    .insert(automations)
    .values({ userId: ownerId, postId, platforms, intervalDays, nextRunAt })
    .returning();

  return NextResponse.json(
    { ...rule, nextRunAt: rule.nextRunAt.toISOString(), createdAt: rule.createdAt.toISOString() },
    { status: 201 }
  );
}
