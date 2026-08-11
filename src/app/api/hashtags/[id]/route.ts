import { db } from "@/db";
import { hashtagGroups } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();

  const updated = await db
    .update(hashtagGroups)
    .set({
      ...(body.name !== undefined && { name: body.name }),
      ...(body.hashtags !== undefined && { hashtags: body.hashtags }),
    })
    .where(eq(hashtagGroups.id, parseInt(id)))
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
  await db.delete(hashtagGroups).where(eq(hashtagGroups.id, parseInt(id)));
  return NextResponse.json({ success: true });
}
