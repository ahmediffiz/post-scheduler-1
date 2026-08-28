import { db } from "@/db";
import { posts } from "@/db/schema";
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
    .update(posts)
    .set({
      ...(body.content !== undefined && { content: body.content }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.scheduledAt !== undefined && {
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      }),
      ...(body.platforms !== undefined && { platforms: body.platforms }),
      lastEditedBy: auth.userId,
      updatedAt: new Date(),
    })
    .where(and(eq(posts.id, parseInt(id)), eq(posts.userId, ownerId)))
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
    .delete(posts)
    .where(and(eq(posts.id, parseInt(id)), eq(posts.userId, ownerId)))
    .returning({ id: posts.id });

  if (!deleted.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
