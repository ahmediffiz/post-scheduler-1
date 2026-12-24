import { db } from "@/db";
import { hashtagGroups } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { BAD_ID, NOT_FOUND, parseId, requireOwner } from "@/lib/api-guard";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const body = await req.json();
  const updated = await db
    .update(hashtagGroups)
    .set({
      ...(typeof body.name === "string" && { name: body.name }),
      ...(Array.isArray(body.hashtags) && { hashtags: body.hashtags }),
    })
    .where(and(eq(hashtagGroups.id, id), eq(hashtagGroups.userId, auth.ownerId)))
    .returning();

  if (!updated.length) return NOT_FOUND;
  return NextResponse.json(updated[0]);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const deleted = await db
    .delete(hashtagGroups)
    .where(and(eq(hashtagGroups.id, id), eq(hashtagGroups.userId, auth.ownerId)))
    .returning({ id: hashtagGroups.id });

  return deleted.length ? NextResponse.json({ success: true }) : NOT_FOUND;
}
