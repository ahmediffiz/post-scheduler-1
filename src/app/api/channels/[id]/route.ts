import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const { id } = await params;
  const body = await req.json();
  const updated = await db
    .update(channels)
    .set({
      ...(body.connected !== undefined && { connected: body.connected }),
      ...(body.name !== undefined && { name: body.name }),
      ...(body.handle !== undefined && { handle: body.handle }),
    })
    .where(and(eq(channels.id, parseInt(id)), eq(channels.userId, ownerId)))
    .returning();

  if (!updated.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(updated[0]);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const { id } = await params;
  const deleted = await db
    .delete(channels)
    .where(and(eq(channels.id, parseInt(id)), eq(channels.userId, ownerId)))
    .returning({ id: channels.id });

  if (!deleted.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
