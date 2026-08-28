import { db } from "@/db";
import { teamMembers, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { workspaceId, ownerId } = await getTeamContext(auth.userId);
  const members = await db
    .select({
      id: teamMembers.id,
      workspaceId: teamMembers.workspaceId,
      userId: teamMembers.userId,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      avatarUrl: users.avatarUrl,
    })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(eq(teamMembers.workspaceId, workspaceId));

  return NextResponse.json(
    members
      .map((m) => ({ ...m, isOwner: m.userId === ownerId, joinedAt: m.joinedAt.toISOString() }))
      .sort((a, b) => (a.isOwner === b.isOwner ? 0 : a.isOwner ? -1 : 1))
  );
}
