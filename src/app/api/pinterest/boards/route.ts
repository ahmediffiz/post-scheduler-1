import { db } from "@/db";
import { channels } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { listPinterestBoards } from "@/lib/pinterest";

/** Boards on the account's connected Pinterest channel, for the compose board picker. */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const [channel] = await db
    .select({ id: channels.id })
    .from(channels)
    .where(and(eq(channels.userId, ownerId), eq(channels.platform, "pinterest"), eq(channels.connected, true)))
    .limit(1);
  if (!channel) return NextResponse.json({ error: "No connected Pinterest account" }, { status: 404 });

  try {
    const boards = await listPinterestBoards(channel.id);
    return NextResponse.json({ boards });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Couldn't load Pinterest boards" },
      { status: 502 }
    );
  }
}
