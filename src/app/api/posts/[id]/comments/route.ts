import { db } from "@/db";
import { postComments, users, notifications, posts } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const comments = await db
    .select({
      id: postComments.id,
      content: postComments.content,
      createdAt: postComments.createdAt,
      userId: postComments.userId,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    })
    .from(postComments)
    .leftJoin(users, eq(postComments.userId, users.id))
    .where(eq(postComments.postId, parseInt(id)))
    .orderBy(desc(postComments.createdAt));

  return NextResponse.json(comments.map(c => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    user: c.firstName ? `${c.firstName} ${c.lastName}` : "Unknown",
  })));
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { content, userId } = await req.json();
  if (!content?.trim()) return NextResponse.json({ error: "Content required" }, { status: 400 });

  const [comment] = await db.insert(postComments).values({
    postId: parseInt(id), userId: userId || null, content: content.trim(),
  }).returning();

  // Notify the post author
  const [post] = await db.select().from(posts).where(eq(posts.id, parseInt(id))).limit(1);
  if (post?.userId && post.userId !== userId) {
    await db.insert(notifications).values({
      userId: post.userId, type: "comment",
      title: "New comment on your post",
      message: content.trim().slice(0, 100),
      linkUrl: `/dashboard/compose`,
    });
  }

  return NextResponse.json(comment, { status: 201 });
}
