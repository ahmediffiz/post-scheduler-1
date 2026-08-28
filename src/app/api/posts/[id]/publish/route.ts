import { db } from "@/db";
import { posts, channels } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { publishToPlatform } from "@/lib/publish";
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

  // Get the post — scoped to the team's shared posts
  const postRows = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, ownerId)))
    .limit(1);

  if (!postRows.length) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const post = postRows[0];
  const results: Record<string, { success: boolean; externalId?: string; error?: string }> = {};

  // Publish to each selected platform
  for (const platform of post.platforms) {
    try {
      const channelRows = await db
        .select()
        .from(channels)
        .where(
          and(
            eq(channels.platform, platform),
            eq(channels.connected, true),
            ...(post.userId ? [eq(channels.userId, post.userId)] : [])
          )
        )
        .limit(1);

      if (!channelRows.length) {
        results[platform] = {
          success: false,
          error: `No connected ${platform} account`,
        };
        continue;
      }

      const externalId = await publishToPlatform(
        platform,
        channelRows[0].id,
        post.content,
        post.mediaUrls.length > 0 ? post.mediaUrls : undefined
      );
      results[platform] = { success: true, externalId };
    } catch (err) {
      results[platform] = {
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      };
    }
  }

  // Update post status. A post that fails on every platform is marked
  // "failed" (not left as "scheduled" forever) so it's visible and
  // retryable instead of looking stuck; a partial success still counts as
  // published, matching the scheduler's behavior in scheduler.ts.
  const anySucceeded = Object.values(results).some((r) => r.success);
  const failureMessages = Object.values(results)
    .filter((r) => !r.success)
    .map((r) => r.error)
    .join("; ");

  const publishedIds: Record<string, string> = {};
  for (const [platform, result] of Object.entries(results)) {
    if (result.externalId) publishedIds[platform] = result.externalId;
  }

  await db
    .update(posts)
    .set({
      status: anySucceeded ? "published" : "failed",
      publishedAt: anySucceeded ? new Date() : post.publishedAt,
      publishedIds: { ...((post.publishedIds as Record<string, string>) || {}), ...publishedIds },
      publishError: failureMessages || null,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, postId));

  return NextResponse.json({
    published: anySucceeded,
    results,
  });
}
