import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey, hasScope } from "@/lib/api-auth";
import { triggerWebhooks } from "@/lib/webhooks";
import { getAccountOwnerId } from "@/lib/team";
import { parseScheduledAt } from "@/lib/timezone";
import { getUserTimeZone } from "@/lib/user-timezone";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:read")) return NextResponse.json({ error: "Missing scope" }, { status: 403 });
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  const [post] = await db.select().from(posts).where(and(eq(posts.id, parseInt(id)), eq(posts.userId, ownerId))).limit(1);
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: { ...post, scheduledAt: post.scheduledAt?.toISOString() ?? null, publishedAt: post.publishedAt?.toISOString() ?? null, createdAt: post.createdAt.toISOString(), updatedAt: post.updatedAt.toISOString() } });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:write")) return NextResponse.json({ error: "Missing scope" }, { status: 403 });
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  const body = await req.json();
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (body.content !== undefined) updateData.content = body.content;
  if (body.status !== undefined) updateData.status = body.status;
  if (body.platforms !== undefined) updateData.platforms = body.platforms;
  if (body.scheduledAt !== undefined) {
    const d = body.scheduledAt ? parseScheduledAt(body.scheduledAt, await getUserTimeZone(auth.userId)) : null;
    if (body.scheduledAt && !d) return NextResponse.json({ error: "Invalid scheduledAt. Use an ISO 8601 date-time." }, { status: 400 });
    updateData.scheduledAt = d;
  }

  const [updated] = await db.update(posts).set(updateData).where(and(eq(posts.id, parseInt(id)), eq(posts.userId, ownerId))).returning();
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await triggerWebhooks("post.updated", { id: updated.id, status: updated.status }, ownerId);
  return NextResponse.json({ data: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:write")) return NextResponse.json({ error: "Missing scope" }, { status: 403 });
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  const [deleted] = await db.delete(posts).where(and(eq(posts.id, parseInt(id)), eq(posts.userId, ownerId))).returning();
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await triggerWebhooks("post.deleted", { id: parseInt(id) }, ownerId);
  return NextResponse.json({ success: true });
}
