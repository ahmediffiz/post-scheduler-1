import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, auth.userId));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const newChannel = await db
    .insert(channels)
    .values({
      userId: auth.userId,
      platform: body.platform,
      name: body.name,
      handle: body.handle,
      connected: body.connected ?? true,
      followers: body.followers ?? 0,
    })
    .returning();
  return NextResponse.json(newChannel[0], { status: 201 });
}
