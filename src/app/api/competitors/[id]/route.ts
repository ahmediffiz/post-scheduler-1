import { db } from "@/db";
import { competitors } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { BAD_ID, NOT_FOUND, parseId, requireOwner } from "@/lib/api-guard";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const body = await req.json();
  // Spreading the raw body here let a caller rewrite userId and move the row
  // between accounts; these are the only fields a client may set.
  const [updated] = await db
    .update(competitors)
    .set({
      ...(typeof body.platform === "string" && { platform: body.platform }),
      ...(typeof body.handle === "string" && { handle: body.handle }),
      ...(typeof body.name === "string" && { name: body.name }),
      ...(typeof body.followers === "number" && { followers: body.followers }),
      ...(typeof body.avgLikes === "number" && { avgLikes: body.avgLikes }),
      ...(typeof body.avgComments === "number" && { avgComments: body.avgComments }),
      ...(body.postFrequency !== undefined && { postFrequency: body.postFrequency }),
      ...(body.notes !== undefined && { notes: body.notes }),
      lastCheckedAt: new Date(),
    })
    .where(and(eq(competitors.id, id), eq(competitors.userId, auth.ownerId)))
    .returning();

  return updated ? NextResponse.json(updated) : NOT_FOUND;
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const deleted = await db
    .delete(competitors)
    .where(and(eq(competitors.id, id), eq(competitors.userId, auth.ownerId)))
    .returning({ id: competitors.id });

  return deleted.length ? NextResponse.json({ success: true }) : NOT_FOUND;
}
