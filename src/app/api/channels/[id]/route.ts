import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { toPublicChannel } from "@/lib/channel-serialize";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const { id } = await params;
  const body = await req.json();

  // Reconnecting has to go through the platform's connect flow so fresh
  // tokens are issued — a disconnected channel has none left to reuse.
  if (body.connected === true) {
    return NextResponse.json({ error: "Reconnect this channel through its connect flow" }, { status: 400 });
  }

  const updated = await db
    .update(channels)
    .set({
      // Disconnecting deletes the stored credentials and platform ids
      // (tokens, Page access tokens, Page/IG ids) rather than just hiding
      // the channel. The connect flows repopulate them on reconnect.
      ...(body.connected === false && {
        connected: false,
        accessToken: null,
        refreshToken: null,
        tokenExpiresAt: null,
        metadata: {},
      }),
      ...(body.name !== undefined && { name: body.name }),
      ...(body.handle !== undefined && { handle: body.handle }),
    })
    .where(and(eq(channels.id, parseInt(id)), eq(channels.userId, ownerId)))
    .returning();

  if (!updated.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(toPublicChannel(updated[0]));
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
    .delete(channels)
    .where(and(eq(channels.id, parseInt(id)), eq(channels.userId, ownerId)))
    .returning({ id: channels.id });

  if (!deleted.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
