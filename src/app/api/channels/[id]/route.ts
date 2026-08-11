import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const updated = await db
    .update(channels)
    .set({
      ...(body.connected !== undefined && { connected: body.connected }),
      ...(body.name !== undefined && { name: body.name }),
      ...(body.handle !== undefined && { handle: body.handle }),
    })
    .where(eq(channels.id, parseInt(id)))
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
  const { id } = await params;
  await db.delete(channels).where(eq(channels.id, parseInt(id)));
  return NextResponse.json({ success: true });
}
