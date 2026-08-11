import { db } from "@/db";
import { posts } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey, hasScope } from "@/lib/api-auth";
import { triggerWebhooks } from "@/lib/webhooks";

/** Public API: List posts */
export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:read")) return NextResponse.json({ error: "Missing scope: posts:read" }, { status: 403 });

  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20");
  const status = req.nextUrl.searchParams.get("status");

  let query = db.select().from(posts).where(eq(posts.userId, auth.userId)).orderBy(desc(posts.createdAt)).limit(Math.min(limit, 100)).$dynamic();
  if (status) query = query.where(eq(posts.status, status));

  const results = await query;
  return NextResponse.json({
    data: results.map(p => ({
      id: p.id, content: p.content, status: p.status,
      platforms: p.platforms, scheduledAt: p.scheduledAt?.toISOString() ?? null,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      likes: p.likes, comments: p.comments, shares: p.shares, impressions: p.impressions,
      createdAt: p.createdAt.toISOString(),
    })),
    meta: { total: results.length, limit },
  });
}

/** Public API: Create a post */
export async function POST(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:write")) return NextResponse.json({ error: "Missing scope: posts:write" }, { status: 403 });

  const body = await req.json();
  if (!body.content?.trim()) return NextResponse.json({ error: "content is required" }, { status: 400 });

  const [post] = await db.insert(posts).values({
    userId: auth.userId,
    content: body.content,
    status: body.scheduledAt ? "scheduled" : (body.status || "draft"),
    platforms: body.platforms || ["twitter"],
    scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
    mediaUrls: body.mediaUrls || [],
  }).returning();

  // Trigger webhook
  await triggerWebhooks("post.created", {
    id: post.id, content: post.content, status: post.status, platforms: post.platforms,
  }, auth.userId);

  return NextResponse.json({
    data: {
      id: post.id, content: post.content, status: post.status,
      platforms: post.platforms, scheduledAt: post.scheduledAt?.toISOString() ?? null,
      createdAt: post.createdAt.toISOString(),
    },
  }, { status: 201 });
}
