import { db } from "@/db";
import { activityLog, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "50");
  const logs = await db
    .select({
      id: activityLog.id,
      action: activityLog.action,
      entityType: activityLog.entityType,
      entityId: activityLog.entityId,
      details: activityLog.details,
      createdAt: activityLog.createdAt,
      userName: users.firstName,
      userLastName: users.lastName,
      userEmail: users.email,
    })
    .from(activityLog)
    .leftJoin(users, eq(activityLog.userId, users.id))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit);

  return NextResponse.json(logs.map(l => ({
    ...l,
    createdAt: l.createdAt.toISOString(),
    user: l.userName ? `${l.userName} ${l.userLastName}` : "System",
  })));
}

export async function POST(req: NextRequest) {
  const { userId, action, entityType, entityId, details, workspaceId } = await req.json();
  if (!action || !entityType) return NextResponse.json({ error: "action and entityType required" }, { status: 400 });
  const [log] = await db.insert(activityLog).values({ userId, action, entityType, entityId, details, workspaceId }).returning();
  return NextResponse.json(log, { status: 201 });
}
