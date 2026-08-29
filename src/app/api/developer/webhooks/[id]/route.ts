import { db } from "@/db";
import { webhooks, webhookLogs } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  const body = await req.json();
  const updateData: Record<string, unknown> = {};
  if (body.url !== undefined) updateData.url = body.url;
  if (body.events !== undefined) updateData.events = body.events;
  if (body.enabled !== undefined) updateData.enabled = body.enabled;
  const [updated] = await db.update(webhooks).set(updateData).where(and(eq(webhooks.id, parseInt(id)), eq(webhooks.userId, ownerId))).returning();
  return updated ? NextResponse.json(updated) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  await db.delete(webhooks).where(and(eq(webhooks.id, parseInt(id)), eq(webhooks.userId, ownerId)));
  return NextResponse.json({ success: true });
}

/** GET — fetch delivery logs for this webhook (ownership-checked so logs/secrets can't leak across accounts) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const { id } = await params;
  const [hook] = await db.select({ id: webhooks.id }).from(webhooks).where(and(eq(webhooks.id, parseInt(id)), eq(webhooks.userId, ownerId))).limit(1);
  if (!hook) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const logs = await db.select().from(webhookLogs)
    .where(eq(webhookLogs.webhookId, parseInt(id)))
    .orderBy(desc(webhookLogs.createdAt))
    .limit(20);
  return NextResponse.json(logs.map(l => ({ ...l, createdAt: l.createdAt.toISOString() })));
}
