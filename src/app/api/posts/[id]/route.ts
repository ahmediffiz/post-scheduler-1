import { db } from "@/db";
import { posts } from "@/db/schema";
import { parsePlatformOptions } from "@/lib/publish";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { parseScheduledAt } from "@/lib/timezone";
import { getUserTimeZone } from "@/lib/user-timezone";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const { id } = await params;
  const body = await req.json();
  let scheduledAt: Date | null | undefined;
  if (body.scheduledAt !== undefined) {
    scheduledAt = null;
    if (body.scheduledAt) {
      scheduledAt = parseScheduledAt(body.scheduledAt, await getUserTimeZone(auth.userId));
      if (!scheduledAt) return NextResponse.json({ error: "Invalid scheduledAt. Use an ISO 8601 date-time." }, { status: 400 });
    }
  }
  const updated = await db
    .update(posts)
    .set({
      ...(body.content !== undefined && { content: body.content }),
      ...(body.status !== undefined && { status: body.status }),
      ...(scheduledAt !== undefined && { scheduledAt }),
      ...(body.platforms !== undefined && { platforms: body.platforms }),
      ...(body.platformOptions !== undefined && { platformOptions: parsePlatformOptions(body.platformOptions) }),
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
