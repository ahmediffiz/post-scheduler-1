import { db } from "@/db";
import { teamMembers, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const wsId = req.nextUrl.searchParams.get("workspaceId");
  const members = wsId
    ? await db.select({ id: teamMembers.id, workspaceId: teamMembers.workspaceId, userId: teamMembers.userId, role: teamMembers.role, joinedAt: teamMembers.joinedAt, firstName: users.firstName, lastName: users.lastName, email: users.email, avatarUrl: users.avatarUrl })
        .from(teamMembers).innerJoin(users, eq(teamMembers.userId, users.id)).where(eq(teamMembers.workspaceId, parseInt(wsId)))
    : await db.select({ id: teamMembers.id, workspaceId: teamMembers.workspaceId, userId: teamMembers.userId, role: teamMembers.role, joinedAt: teamMembers.joinedAt, firstName: users.firstName, lastName: users.lastName, email: users.email, avatarUrl: users.avatarUrl })
        .from(teamMembers).innerJoin(users, eq(teamMembers.userId, users.id));
  return NextResponse.json(members);
}
