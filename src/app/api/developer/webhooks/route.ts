import { db } from "@/db";
import { webhooks } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { generateWebhookSecret } from "@/lib/webhooks";

export async function GET() {
  const all = await db.select().from(webhooks).orderBy(desc(webhooks.createdAt));
  return NextResponse.json(all.map(w => ({
    ...w,
    lastTriggeredAt: w.lastTriggeredAt?.toISOString() ?? null,
    createdAt: w.createdAt.toISOString(),
  })));
}

export async function POST(req: NextRequest) {
  const { url, events, userId } = await req.json();
  if (!url) return NextResponse.json({ error: "URL required" }, { status: 400 });

  const secret = generateWebhookSecret();
  const [hook] = await db.insert(webhooks).values({
    userId: userId || 1,
    url,
    events: events || ["post.published"],
    secret,
  }).returning();

  return NextResponse.json({
    ...hook,
    secret, // Show once on creation
    message: "Save the secret for signature verification.",
    createdAt: hook.createdAt.toISOString(),
  }, { status: 201 });
}
