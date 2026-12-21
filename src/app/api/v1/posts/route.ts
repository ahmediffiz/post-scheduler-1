import { db } from "@/db";
import { posts } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey, hasScope } from "@/lib/api-auth";
import { triggerWebhooks } from "@/lib/webhooks";
import { publishPostRecord } from "@/lib/publish";
import { getAccountOwnerId } from "@/lib/team";
import { parseScheduledAt } from "@/lib/timezone";
import { getUserTimeZone } from "@/lib/user-timezone";

/** Public API: List posts */
export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:read")) return NextResponse.json({ error: "Missing scope: posts:read" }, { status: 403 });
  const ownerId = await getAccountOwnerId(auth.userId);

  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20");
  const status = req.nextUrl.searchParams.get("status");

  // Both conditions must go into a single where(). Drizzle *replaces* the
  // clause on a second .where() rather than AND-ing it, so chaining the status
  // filter used to drop the ownership filter entirely — any valid API key
  // listing ?status=published got every account's posts.
  const results = await db
    .select()
    .from(posts)
    .where(
      status
        ? and(eq(posts.userId, ownerId), eq(posts.status, status))
        : eq(posts.userId, ownerId)
    )
    .orderBy(desc(posts.createdAt))
    .limit(Math.min(limit, 100));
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

/** Public API: Create a post, optionally publishing it immediately (body.publish: true) */
export async function POST(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "posts:write")) return NextResponse.json({ error: "Missing scope: posts:write" }, { status: 403 });
  const ownerId = await getAccountOwnerId(auth.userId);

  const body = await req.json();
  if (!body.content?.trim()) return NextResponse.json({ error: "content is required" }, { status: 400 });

  const shouldPublishNow = body.publish === true;
  const scheduledAt = body.scheduledAt ? parseScheduledAt(body.scheduledAt, await getUserTimeZone(auth.userId)) : null;
  if (body.scheduledAt && !scheduledAt) return NextResponse.json({ error: "Invalid scheduledAt. Use an ISO 8601 date-time." }, { status: 400 });

  const [post] = await db.insert(posts).values({
    userId: ownerId,
    content: body.content,
    status: shouldPublishNow ? "scheduled" : (body.scheduledAt ? "scheduled" : (body.status || "draft")),
    platforms: body.platforms || ["twitter"],
    scheduledAt,
    mediaUrls: body.mediaUrls || [],
  }).returning();

  await triggerWebhooks("post.created", {
    id: post.id, content: post.content, status: post.status, platforms: post.platforms,
  }, ownerId);

  if (shouldPublishNow) {
    const { published, results } = await publishPostRecord(post.id);
    const [updated] = await db.select().from(posts).where(eq(posts.id, post.id)).limit(1);
    return NextResponse.json({
      data: {
        id: updated.id, content: updated.content, status: updated.status,
        platforms: updated.platforms, publishedAt: updated.publishedAt?.toISOString() ?? null,
        createdAt: updated.createdAt.toISOString(),
      },
      published,
      results,
    }, { status: 201 });
  }

  return NextResponse.json({
    data: {
      id: post.id, content: post.content, status: post.status,
      platforms: post.platforms, scheduledAt: post.scheduledAt?.toISOString() ?? null,
      createdAt: post.createdAt.toISOString(),
    },
  }, { status: 201 });
}
