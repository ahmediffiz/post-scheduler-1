import { db } from "@/db";
import { teamMembers, activityLog } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

/** Admin-only: change a fellow team member's role. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const { role } = await req.json();
  if (!role || !["admin", "member"].includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const ctx = await getTeamContext(auth.userId);
  if (ctx.role !== "admin") {
    return NextResponse.json({ error: "Only team admins can change roles" }, { status: 403 });
  }

  const [target] = await db.select().from(teamMembers).where(eq(teamMembers.id, parseInt(id))).limit(1);
  if (!target || target.workspaceId !== ctx.workspaceId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (target.userId === ctx.ownerId) {
    return NextResponse.json({ error: "The team owner's role can't be changed" }, { status: 400 });
  }

  const [updated] = await db.update(teamMembers).set({ role }).where(eq(teamMembers.id, target.id)).returning();
  await db.insert(activityLog).values({
    workspaceId: updated.workspaceId, userId: auth.userId, action: "role_changed",
    entityType: "member", entityId: updated.id, details: `Changed to ${role}`,
  });
  return NextResponse.json(updated);
}

/** Admins can remove any fellow member; a member can also remove themselves (leave). */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const ctx = await getTeamContext(auth.userId);

  const [target] = await db.select().from(teamMembers).where(eq(teamMembers.id, parseInt(id))).limit(1);
  if (!target || target.workspaceId !== ctx.workspaceId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isSelf = target.userId === auth.userId;
  if (!isSelf && ctx.role !== "admin") {
    return NextResponse.json({ error: "Only team admins can remove members" }, { status: 403 });
  }
  if (target.userId === ctx.ownerId) {
    return NextResponse.json({ error: "The team owner can't be removed or leave the team" }, { status: 400 });
  }

  await db.delete(teamMembers).where(and(eq(teamMembers.id, target.id), eq(teamMembers.workspaceId, ctx.workspaceId)));
  await db.insert(activityLog).values({
    workspaceId: target.workspaceId, userId: auth.userId, action: isSelf ? "member_left" : "member_removed",
    entityType: "member", entityId: target.id, details: isSelf ? "Left the team" : "Removed from team",
  });
  return NextResponse.json({ success: true });
}
