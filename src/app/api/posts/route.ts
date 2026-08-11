import { db } from "@/db";
import { posts } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, auth.userId))
    .orderBy(desc(posts.createdAt));
  return NextResponse.json(allPosts);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const newPost = await db
    .insert(posts)
    .values({
      userId: auth.userId,
      content: body.content,
      status: body.status || "draft",
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      platforms: body.platforms || [],
      mediaUrls: body.mediaUrls || [],
    })
    .returning();
  return NextResponse.json(newPost[0], { status: 201 });
}
