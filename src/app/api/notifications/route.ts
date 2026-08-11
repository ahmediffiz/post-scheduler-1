import { db } from "@/db";
import { notifications } from "@/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  const unreadOnly = req.nextUrl.searchParams.get("unread") === "true";

  const filters = [];
  if (userId) filters.push(eq(notifications.userId, parseInt(userId)));
  if (unreadOnly) filters.push(eq(notifications.read, false));

  const all = await db.select().from(notifications)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  return NextResponse.json(all.map(n => ({ ...n, createdAt: n.createdAt.toISOString() })));
}

/** Mark notifications as read */
export async function PATCH(req: NextRequest) {
  const { ids, markAllRead, userId } = await req.json();

  if (markAllRead && userId) {
    await db.update(notifications).set({ read: true }).where(eq(notifications.userId, userId));
    return NextResponse.json({ success: true });
  }

  if (ids && Array.isArray(ids)) {
    for (const id of ids) {
      await db.update(notifications).set({ read: true }).where(eq(notifications.id, id));
    }
    return NextResponse.json({ success: true, count: ids.length });
  }

  return NextResponse.json({ error: "ids or markAllRead+userId required" }, { status: 400 });
}
