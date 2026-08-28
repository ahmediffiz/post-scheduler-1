import { db } from "@/db";
import { workspaces, teamMembers } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

async function requireWorkspaceAdmin(userId: number, workspaceId: number) {
  const [membership] = await db.select().from(teamMembers)
    .where(and(eq(teamMembers.workspaceId, workspaceId), eq(teamMembers.userId, userId))).limit(1);
  return membership?.role === "admin";
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const workspaceId = parseInt(id);
  if (!(await requireWorkspaceAdmin(auth.userId, workspaceId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const [updated] = await db
    .update(workspaces)
    .set({ ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim().slice(0, 255) } : {}) })
    .where(eq(workspaces.id, workspaceId))
    .returning();
  return updated ? NextResponse.json(updated) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
