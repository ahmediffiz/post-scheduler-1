import { db } from "@/db";
import { publishResults } from "@/db/schema";
import { desc, inArray } from "drizzle-orm";
import { FAILED_POST_STATUSES, type PlatformState } from "./post-status";

type PublishResultRow = typeof publishResults.$inferSelect;

/** The most recent publish_results row for each (post, platform), keyed by post id then platform. */
export async function getLatestPublishResults(
  postIds: number[]
): Promise<Map<number, Record<string, PublishResultRow>>> {
  const byPost = new Map<number, Record<string, PublishResultRow>>();
  if (!postIds.length) return byPost;

  const rows = await db
    .selectDistinctOn([publishResults.postId, publishResults.platform])
    .from(publishResults)
    .where(inArray(publishResults.postId, postIds))
    .orderBy(publishResults.postId, publishResults.platform, desc(publishResults.attemptedAt), desc(publishResults.id));

  for (const row of rows) {
    const entry = byPost.get(row.postId) ?? {};
    entry[row.platform] = row;
    byPost.set(row.postId, entry);
  }
  return byPost;
}

interface PostLike {
  id: number;
  status: string;
  platforms: string[];
  publishedIds: unknown;
  publishError: string | null;
}

/**
 * Per-platform state for each post, for the dashboard's status badges.
 * Posts published before per-platform results were recorded fall back to
 * their published ids and combined publish error.
 */
export async function getPlatformStates(postList: PostLike[]): Promise<Map<number, PlatformState[]>> {
  const latest = await getLatestPublishResults(postList.map((p) => p.id));
  const states = new Map<number, PlatformState[]>();

  for (const post of postList) {
    const rows = latest.get(post.id) ?? {};
    const legacyIds = (post.publishedIds as Record<string, string>) || {};
    states.set(
      post.id,
      post.platforms.map((platform): PlatformState => {
        const row = rows[platform];
        if (row) {
          return {
            platform,
            status: row.status === "published" ? "published" : "failed",
            error: row.error,
            externalUrl: row.externalUrl,
            attemptedAt: row.attemptedAt.toISOString(),
          };
        }
        if (legacyIds[platform]) return { platform, status: "published" };
        if (FAILED_POST_STATUSES.includes(post.status)) {
          return { platform, status: "failed", error: post.publishError };
        }
        return { platform, status: "pending" };
      })
    );
  }
  return states;
}
