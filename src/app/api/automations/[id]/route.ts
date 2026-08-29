import { db } from "@/db";
import { automations } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

/** Toggle an automation on/off. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  const body = await req.json();
  const updateData: Record<string, unknown> = {};
  if (body.enabled !== undefined) updateData.enabled = !!body.enabled;

  const [updated] = await db
    .update(automations)
    .set(updateData)
    .where(and(eq(automations.id, parseInt(id)), eq(automations.userId, ownerId)))
    .returning();
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ ...updated, nextRunAt: updated.nextRunAt.toISOString(), createdAt: updated.createdAt.toISOString() });
}

/** Delete an automation rule. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  await db.delete(automations).where(and(eq(automations.id, parseInt(id)), eq(automations.userId, ownerId)));
  return NextResponse.json({ success: true });
}
