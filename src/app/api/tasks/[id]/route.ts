import { db } from "@/db";
import { tasks } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { workspaceId } = await getTeamContext(auth.userId);
  const { id } = await params;
  const body = await req.json();
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (body.status !== undefined) updateData.status = body.status;
  if (body.title !== undefined) updateData.title = body.title;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.dueDate !== undefined) updateData.dueDate = body.dueDate ? new Date(body.dueDate) : null;
  if (body.assignedTo !== undefined) updateData.assignedTo = body.assignedTo;

  const [updated] = await db.update(tasks).set(updateData)
    .where(and(eq(tasks.id, parseInt(id)), eq(tasks.workspaceId, workspaceId)))
    .returning();
  return updated ? NextResponse.json(updated) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { workspaceId } = await getTeamContext(auth.userId);
  const { id } = await params;
  const deleted = await db.delete(tasks)
    .where(and(eq(tasks.id, parseInt(id)), eq(tasks.workspaceId, workspaceId)))
    .returning({ id: tasks.id });
  return deleted.length ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
