import { db } from "@/db";
import { competitors } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(competitors)
    .where(eq(competitors.userId, auth.ownerId))
    .orderBy(desc(competitors.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const { platform, handle, name, followers, avgLikes, avgComments, postFrequency, notes } = await req.json();
  if (!handle || !platform) return NextResponse.json({ error: "Platform and handle required" }, { status: 400 });

  const [comp] = await db.insert(competitors).values({
    userId: auth.ownerId,
    platform, handle, name: name || handle, followers: followers || 0,
    avgLikes: avgLikes || 0, avgComments: avgComments || 0,
    postFrequency, notes,
  }).returning();
  return NextResponse.json(comp, { status: 201 });
}
