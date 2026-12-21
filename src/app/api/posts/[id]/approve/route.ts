import { db } from "@/db";
import { posts } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { BAD_ID, NOT_FOUND, parseId, requireOwner } from "@/lib/api-guard";

/**
 * Submit for approval / approve / reject a post.
 *
 * This had no auth at all, so a post id was enough for anyone to approve
 * someone else's post — including flipping a pending post to "scheduled",
 * which hands it to the publish cron and out to their real accounts.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const postId = parseId((await params).id);
  if (postId === null) return BAD_ID;

  const { action, note } = await req.json();

  const scope = and(eq(posts.id, postId), eq(posts.userId, auth.ownerId));
  const [post] = await db.select().from(posts).where(scope).limit(1);
  if (!post) return NOT_FOUND;

  if (action === "submit") {
    await db.update(posts).set({
      status: "pending_approval",
      approvalStatus: "pending",
      approvalNote: note || null,
      updatedAt: new Date(),
    }).where(scope);
    return NextResponse.json({ status: "pending_approval" });
  }

  if (action === "approve") {
    await db.update(posts).set({
      status: post.scheduledAt ? "scheduled" : "approved",
      approvalStatus: "approved",
      approvalNote: note || null,
      approvedBy: auth.userId,
      updatedAt: new Date(),
    }).where(scope);
    return NextResponse.json({ status: "approved" });
  }

  if (action === "reject") {
    await db.update(posts).set({
      status: "rejected",
      approvalStatus: "rejected",
      approvalNote: note || "Rejected without note",
      approvedBy: auth.userId,
      updatedAt: new Date(),
    }).where(scope);
    return NextResponse.json({ status: "rejected" });
  }

  return NextResponse.json({ error: "Invalid action. Use: submit, approve, reject" }, { status: 400 });
}
