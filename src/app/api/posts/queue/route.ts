import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq, and, inArray, asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { parseScheduledAt } from "@/lib/timezone";
import { getUserTimeZone } from "@/lib/user-timezone";

/**
 * GET — Fetch queued (scheduled + draft + failed + partially failed) posts for the current
 * team, ordered by queue position
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const queued = await db
    .select()
    .from(posts)
    .where(and(eq(posts.userId, ownerId), inArray(posts.status, ["scheduled", "draft", "failed", "partially_failed"])))
    .orderBy(asc(posts.queueOrder), asc(posts.scheduledAt));

  const serialized = queued.map((p) => ({
    ...p,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  return NextResponse.json(serialized);
}

/**
 * PATCH — Reorder queue or bulk update the current team's posts
 * Body: { reorder: [{ id: number, queueOrder: number }] }
 *    or: { bulkAction: "delete" | "schedule" | "draft", ids: number[], scheduledAt?: string }
 */
export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const body = await req.json();

  // Reorder
  if (body.reorder && Array.isArray(body.reorder)) {
    for (const item of body.reorder) {
      await db
        .update(posts)
        .set({ queueOrder: item.queueOrder, updatedAt: new Date() })
        .where(and(eq(posts.id, item.id), eq(posts.userId, ownerId)));
    }
    return NextResponse.json({ success: true, action: "reorder" });
  }

  // Bulk actions
  if (body.bulkAction && body.ids && Array.isArray(body.ids)) {
    const ids = body.ids as number[];
    const scope = and(inArray(posts.id, ids), eq(posts.userId, ownerId));

    if (body.bulkAction === "delete") {
      const deleted = await db.delete(posts).where(scope).returning({ id: posts.id });
      return NextResponse.json({ success: true, action: "delete", count: deleted.length });
    }

    if (body.bulkAction === "draft") {
      const updated = await db
        .update(posts)
        .set({ status: "draft", scheduledAt: null, lastEditedBy: auth.userId, updatedAt: new Date() })
        .where(scope)
        .returning({ id: posts.id });
      return NextResponse.json({ success: true, action: "draft", count: updated.length });
    }

    if (body.bulkAction === "schedule" && body.scheduledAt) {
      const scheduledAt = parseScheduledAt(body.scheduledAt, await getUserTimeZone(auth.userId));
      if (!scheduledAt) return NextResponse.json({ error: "Invalid scheduledAt. Use an ISO 8601 date-time." }, { status: 400 });
      const updated = await db
        .update(posts)
        .set({
          status: "scheduled",
          scheduledAt,
          publishError: null,
          lastEditedBy: auth.userId,
          updatedAt: new Date(),
        })
        .where(scope)
        .returning({ id: posts.id });
      return NextResponse.json({ success: true, action: "schedule", count: updated.length });
    }
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}
