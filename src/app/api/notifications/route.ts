import { db } from "@/db";
import { notifications } from "@/db/schema";
import { desc, eq, and, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const unreadOnly = req.nextUrl.searchParams.get("unread") === "true";
  const filters = [eq(notifications.userId, auth.userId)];
  if (unreadOnly) filters.push(eq(notifications.read, false));

  const all = await db.select().from(notifications)
    .where(and(...filters))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  return NextResponse.json(all.map(n => ({ ...n, createdAt: n.createdAt.toISOString() })));
}

/** Mark the caller's own notifications as read. */
export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { ids, markAllRead } = await req.json();

  if (markAllRead) {
    await db.update(notifications).set({ read: true }).where(eq(notifications.userId, auth.userId));
    return NextResponse.json({ success: true });
  }

  if (ids && Array.isArray(ids)) {
    await db.update(notifications).set({ read: true })
      .where(and(inArray(notifications.id, ids), eq(notifications.userId, auth.userId)));
    return NextResponse.json({ success: true, count: ids.length });
  }

  return NextResponse.json({ error: "ids or markAllRead required" }, { status: 400 });
}
