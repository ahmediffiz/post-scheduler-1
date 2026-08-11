import { db } from "@/db";
import { teamMembers, activityLog } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role } = await req.json();
  if (!role || !["admin", "editor", "viewer"].includes(role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  const [updated] = await db.update(teamMembers).set({ role }).where(eq(teamMembers.id, parseInt(id))).returning();
  if (updated) {
    await db.insert(activityLog).values({ workspaceId: updated.workspaceId, userId: updated.userId, action: "role_changed", entityType: "member", entityId: updated.id, details: `Role changed to ${role}` });
  }
  return updated ? NextResponse.json(updated) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [member] = await db.select().from(teamMembers).where(eq(teamMembers.id, parseInt(id))).limit(1);
  if (member) {
    await db.insert(activityLog).values({ workspaceId: member.workspaceId, userId: member.userId, action: "member_removed", entityType: "member", entityId: member.id, details: "Removed from workspace" });
  }
  await db.delete(teamMembers).where(eq(teamMembers.id, parseInt(id)));
  return NextResponse.json({ success: true });
}
