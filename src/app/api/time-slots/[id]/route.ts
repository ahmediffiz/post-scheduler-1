import { db } from "@/db";
import { timeSlots } from "@/db/schema";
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
    .update(timeSlots)
    .set({
      ...(typeof body.name === "string" && { name: body.name }),
      ...(Array.isArray(body.days) && { days: body.days }),
      ...(typeof body.time === "string" && { time: body.time }),
      ...(Array.isArray(body.platforms) && { platforms: body.platforms }),
      ...(typeof body.enabled === "boolean" && { enabled: body.enabled }),
    })
    .where(and(eq(timeSlots.id, id), eq(timeSlots.userId, auth.ownerId)))
    .returning();

  return updated ? NextResponse.json(updated) : NOT_FOUND;
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId((await params).id);
  if (id === null) return BAD_ID;

  const deleted = await db
    .delete(timeSlots)
    .where(and(eq(timeSlots.id, id), eq(timeSlots.userId, auth.ownerId)))
    .returning({ id: timeSlots.id });

  return deleted.length ? NextResponse.json({ success: true }) : NOT_FOUND;
}
