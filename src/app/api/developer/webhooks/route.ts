import { db } from "@/db";
import { webhooks } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { generateWebhookSecret } from "@/lib/webhooks";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

/** List webhooks for the account. Webhooks fire on account-owned posts (see triggerWebhooks), so they're scoped to the account owner like channels/posts. */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const all = await db.select().from(webhooks).where(eq(webhooks.userId, ownerId)).orderBy(desc(webhooks.createdAt));
  return NextResponse.json(all.map(w => ({
    ...w,
    lastTriggeredAt: w.lastTriggeredAt?.toISOString() ?? null,
    createdAt: w.createdAt.toISOString(),
  })));
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const ownerId = await getAccountOwnerId(auth.userId);

  const { url, events } = await req.json();
  if (!url) return NextResponse.json({ error: "URL required" }, { status: 400 });

  const secret = generateWebhookSecret();
  const [hook] = await db.insert(webhooks).values({
    userId: ownerId,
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
