import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq, and, inArray, asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET — Fetch queued (scheduled + draft) posts, ordered by queue position
 */
export async function GET() {
  const queued = await db
    .select()
    .from(posts)
    .where(inArray(posts.status, ["scheduled", "draft"]))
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
 * PATCH — Reorder queue or bulk update posts
 * Body: { reorder: [{ id: number, queueOrder: number }] }
 *    or: { bulkAction: "delete" | "schedule" | "draft", ids: number[] }
 */
export async function PATCH(req: NextRequest) {
  const body = await req.json();

  // Reorder
  if (body.reorder && Array.isArray(body.reorder)) {
    for (const item of body.reorder) {
      await db
        .update(posts)
        .set({ queueOrder: item.queueOrder, updatedAt: new Date() })
        .where(eq(posts.id, item.id));
    }
    return NextResponse.json({ success: true, action: "reorder" });
  }

  // Bulk actions
  if (body.bulkAction && body.ids && Array.isArray(body.ids)) {
    const ids = body.ids as number[];

    if (body.bulkAction === "delete") {
      for (const id of ids) {
        await db.delete(posts).where(eq(posts.id, id));
      }
      return NextResponse.json({ success: true, action: "delete", count: ids.length });
    }

    if (body.bulkAction === "draft") {
      for (const id of ids) {
        await db.update(posts).set({ status: "draft", scheduledAt: null, updatedAt: new Date() }).where(eq(posts.id, id));
      }
      return NextResponse.json({ success: true, action: "draft", count: ids.length });
    }

    if (body.bulkAction === "schedule" && body.scheduledAt) {
      for (const id of ids) {
        await db.update(posts).set({
          status: "scheduled",
          scheduledAt: new Date(body.scheduledAt),
          updatedAt: new Date(),
        }).where(eq(posts.id, id));
      }
      return NextResponse.json({ success: true, action: "schedule", count: ids.length });
    }
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}
