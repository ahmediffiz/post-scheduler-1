import { db } from "@/db";
import { posts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/** Submit for approval / approve / reject a post */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { action, note } = await req.json();
  const postId = parseInt(id);

  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  if (action === "submit") {
    await db.update(posts).set({
      status: "pending_approval",
      approvalStatus: "pending",
      approvalNote: note || null,
      updatedAt: new Date(),
    }).where(eq(posts.id, postId));
    return NextResponse.json({ status: "pending_approval" });
  }

  if (action === "approve") {
    await db.update(posts).set({
      status: post.scheduledAt ? "scheduled" : "approved",
      approvalStatus: "approved",
      approvalNote: note || null,
      updatedAt: new Date(),
    }).where(eq(posts.id, postId));
    return NextResponse.json({ status: "approved" });
  }

  if (action === "reject") {
    await db.update(posts).set({
      status: "rejected",
      approvalStatus: "rejected",
      approvalNote: note || "Rejected without note",
      updatedAt: new Date(),
    }).where(eq(posts.id, postId));
    return NextResponse.json({ status: "rejected" });
  }

  return NextResponse.json({ error: "Invalid action. Use: submit, approve, reject" }, { status: 400 });
}
