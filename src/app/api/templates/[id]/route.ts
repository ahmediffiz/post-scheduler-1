import { db } from "@/db";
import { templates } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { BAD_ID, NOT_FOUND, parseId, requireOwner } from "@/lib/api-guard";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const body = await req.json();
  // Only these columns are writable. The previous `.set(body)` passed the raw
  // request body straight through, so a caller could rewrite userId — handing
  // their own row to another account, or claiming someone else's.
  const [updated] = await db
    .update(templates)
    .set({
      ...(typeof body.name === "string" && { name: body.name }),
      ...(typeof body.content === "string" && { content: body.content }),
      ...(Array.isArray(body.platforms) && { platforms: body.platforms }),
      ...(body.categoryId !== undefined && { categoryId: body.categoryId }),
    })
    .where(and(eq(templates.id, id), eq(templates.userId, auth.ownerId)))
    .returning();

  return updated ? NextResponse.json(updated) : NOT_FOUND;
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const deleted = await db
    .delete(templates)
    .where(and(eq(templates.id, id), eq(templates.userId, auth.ownerId)))
    .returning({ id: templates.id });

  return deleted.length ? NextResponse.json({ success: true }) : NOT_FOUND;
}
