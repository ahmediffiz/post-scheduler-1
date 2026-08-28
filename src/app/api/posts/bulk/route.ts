import { db } from "@/db";
import { posts } from "@/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

/**
 * Bulk create posts from CSV-like data.
 * Body: { posts: [{ content, platforms, scheduledAt?, status?, categoryId? }] }
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const items = body.posts;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Posts array required" }, { status: 400 });
    }

    if (items.length > 100) {
      return NextResponse.json({ error: "Max 100 posts per batch" }, { status: 400 });
    }

    const ownerId = await getAccountOwnerId(auth.userId);
    const created = [];
    for (const item of items) {
      if (!item.content?.trim()) continue;
      const [post] = await db.insert(posts).values({
        userId: ownerId,
        lastEditedBy: auth.userId,
        content: item.content.trim(),
        platforms: item.platforms || ["twitter"],
        status: item.scheduledAt ? "scheduled" : (item.status || "draft"),
        scheduledAt: item.scheduledAt ? new Date(item.scheduledAt) : null,
        categoryId: item.categoryId || null,
        mediaUrls: [],
      }).returning();
      created.push(post);
    }

    return NextResponse.json({ created: created.length, posts: created }, { status: 201 });
  } catch (error) {
    console.error("Bulk import error:", error);
    return NextResponse.json({ error: "Bulk import failed" }, { status: 500 });
  }
}
