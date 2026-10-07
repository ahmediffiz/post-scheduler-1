import { db } from "@/db";
import { channels, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { assertWithinLimit, PlanLimitError } from "@/lib/plans";
import { toPublicChannel } from "@/lib/channel-serialize";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const all = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, ownerId));
  return NextResponse.json(all.map(toPublicChannel));
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const [owner] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, ownerId)).limit(1);

  try {
    const existing = await db.select({ id: channels.id }).from(channels).where(eq(channels.userId, ownerId));
    assertWithinLimit(owner?.plan || "starter", "channels", existing.length, "connected channels");
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    throw err;
  }

  const body = await req.json();
  const newChannel = await db
    .insert(channels)
    .values({
      userId: ownerId,
      platform: body.platform,
      name: body.name,
      handle: body.handle,
      connected: body.connected ?? true,
      followers: body.followers ?? 0,
    })
    .returning();
  return NextResponse.json(toPublicChannel(newChannel[0]), { status: 201 });
}
