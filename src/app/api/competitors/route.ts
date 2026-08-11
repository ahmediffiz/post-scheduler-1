import { db } from "@/db";
import { competitors } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const all = await db.select().from(competitors).orderBy(desc(competitors.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const { platform, handle, name, followers, avgLikes, avgComments, postFrequency, notes } = await req.json();
  if (!handle || !platform) return NextResponse.json({ error: "Platform and handle required" }, { status: 400 });
  const [comp] = await db.insert(competitors).values({
    platform, handle, name: name || handle, followers: followers || 0,
    avgLikes: avgLikes || 0, avgComments: avgComments || 0,
    postFrequency, notes,
  }).returning();
  return NextResponse.json(comp, { status: 201 });
}
