import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { publishPostRecord } from "@/lib/publish";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ownerId = await getAccountOwnerId(auth.userId);
  const { id } = await params;
  const postId = parseInt(id);

  // Confirm the post belongs to the caller's team before publishing it.
  const [post] = await db.select({ id: posts.id }).from(posts).where(and(eq(posts.id, postId), eq(posts.userId, ownerId))).limit(1);
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const { published, results } = await publishPostRecord(postId);
  return NextResponse.json({ published, results });
}
