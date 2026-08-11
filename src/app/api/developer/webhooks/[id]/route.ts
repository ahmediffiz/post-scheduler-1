import { db } from "@/db";
import { webhooks, webhookLogs } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const updateData: Record<string, unknown> = {};
  if (body.url !== undefined) updateData.url = body.url;
  if (body.events !== undefined) updateData.events = body.events;
  if (body.enabled !== undefined) updateData.enabled = body.enabled;
  const [updated] = await db.update(webhooks).set(updateData).where(eq(webhooks.id, parseInt(id))).returning();
  return updated ? NextResponse.json(updated) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.delete(webhooks).where(eq(webhooks.id, parseInt(id)));
  return NextResponse.json({ success: true });
}

/** GET — fetch delivery logs for this webhook */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const logs = await db.select().from(webhookLogs)
    .where(eq(webhookLogs.webhookId, parseInt(id)))
    .orderBy(desc(webhookLogs.createdAt))
    .limit(20);
  return NextResponse.json(logs.map(l => ({ ...l, createdAt: l.createdAt.toISOString() })));
}
