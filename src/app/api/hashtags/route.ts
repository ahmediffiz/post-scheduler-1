import { db } from "@/db";
import { hashtagGroups } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const groups = await db
    .select()
    .from(hashtagGroups)
    .orderBy(desc(hashtagGroups.createdAt));

  return NextResponse.json(groups);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, hashtags } = body;

  if (!name || !hashtags || !Array.isArray(hashtags)) {
    return NextResponse.json({ error: "Name and hashtags array required" }, { status: 400 });
  }

  const [group] = await db
    .insert(hashtagGroups)
    .values({ name, hashtags })
    .returning();

  return NextResponse.json(group, { status: 201 });
}
