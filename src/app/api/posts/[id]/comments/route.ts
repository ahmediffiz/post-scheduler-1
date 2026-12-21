import { db } from "@/db";
import { postComments, users, notifications, posts } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { BAD_ID, NOT_FOUND, parseId, requireOwner } from "@/lib/api-guard";

/** Confirms the post belongs to the caller's account before touching its thread. */
async function loadOwnedPost(postId: number, ownerId: number) {
  const [post] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, ownerId)))
    .limit(1);
  return post ?? null;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const postId = parseId((await params).id);
  if (postId === null) return BAD_ID;
  if (!(await loadOwnedPost(postId, auth.ownerId))) return NOT_FOUND;

  const comments = await db
    .select({
      id: postComments.id,
      content: postComments.content,
      createdAt: postComments.createdAt,
      userId: postComments.userId,
      firstName: users.firstName,
      lastName: users.lastName,
      // email is deliberately not selected — the thread only needs a display
      // name, and this response previously handed every commenter's address
      // to anyone who could guess a post id.
    })
    .from(postComments)
    .leftJoin(users, eq(postComments.userId, users.id))
    .where(eq(postComments.postId, postId))
    .orderBy(desc(postComments.createdAt));

  return NextResponse.json(comments.map(c => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    user: c.firstName ? `${c.firstName} ${c.lastName}` : "Unknown",
  })));
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const postId = parseId((await params).id);
  if (postId === null) return BAD_ID;

  const post = await loadOwnedPost(postId, auth.ownerId);
  if (!post) return NOT_FOUND;

  const { content } = await req.json();
  if (!content?.trim()) return NextResponse.json({ error: "Content required" }, { status: 400 });

  // The author is the authenticated caller. Taking userId from the body let
  // anyone post a comment under any account's name.
  const [comment] = await db.insert(postComments).values({
    postId, userId: auth.userId, content: content.trim(),
  }).returning();

  // Notify the post author
  if (post.userId && post.userId !== auth.userId) {
    await db.insert(notifications).values({
      userId: post.userId, type: "comment",
      title: "New comment on your post",
      message: content.trim().slice(0, 100),
      linkUrl: `/dashboard/compose`,
    });
  }

  return NextResponse.json(comment, { status: 201 });
}
