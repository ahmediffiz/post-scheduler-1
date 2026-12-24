import { db } from "@/db";
import { categories } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { BAD_ID, NOT_FOUND, parseId, requireOwner } from "@/lib/api-guard";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const body = await req.json();
  const [updated] = await db
    .update(categories)
    .set({
      ...(typeof body.name === "string" && { name: body.name }),
      ...(typeof body.color === "string" && { color: body.color }),
    })
    .where(and(eq(categories.id, id), eq(categories.userId, auth.ownerId)))
    .returning();

  return updated ? NextResponse.json(updated) : NOT_FOUND;
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, auth.ownerId)))
    .returning({ id: categories.id });

  return deleted.length ? NextResponse.json({ success: true }) : NOT_FOUND;
}
