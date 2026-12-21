import { db } from "@/db";
import { hashtagGroups } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const groups = await db
    .select()
    .from(hashtagGroups)
    .where(eq(hashtagGroups.userId, auth.ownerId))
    .orderBy(desc(hashtagGroups.createdAt));

  return NextResponse.json(groups);
}

export async function POST(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { name, hashtags } = body;

  if (!name || !hashtags || !Array.isArray(hashtags)) {
    return NextResponse.json({ error: "Name and hashtags array required" }, { status: 400 });
  }

  const [group] = await db
    .insert(hashtagGroups)
    .values({ userId: auth.ownerId, name, hashtags })
    .returning();

  return NextResponse.json(group, { status: 201 });
}
