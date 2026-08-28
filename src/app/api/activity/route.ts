import { db } from "@/db";
import { activityLog, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "50"), 100);
  const { workspaceId } = await getTeamContext(auth.userId);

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
    .where(eq(activityLog.workspaceId, workspaceId))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit);

  return NextResponse.json(logs.map(l => ({
    ...l,
    createdAt: l.createdAt.toISOString(),
    user: l.userName ? `${l.userName} ${l.userLastName}` : "System",
  })));
}
