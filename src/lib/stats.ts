import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { users, posts } from "@/db/schema";
import { count, inArray } from "drizzle-orm";
import { PUBLISHED_POST_STATUSES } from "./post-status";

// Accurate — keep in sync with the number of integrations in src/lib/platforms.ts.
const PLATFORM_COUNT = 14;

/**
 * Real, database-backed numbers for marketing pages — never hardcode growth stats.
 * Cached for 5 minutes so marketing pages don't hit the DB on every visit.
 */
export const getPublicStats = unstable_cache(
  async () => {
    const [[{ userCount }], [{ publishedCount }]] = await Promise.all([
      db.select({ userCount: count() }).from(users),
      db.select({ publishedCount: count() }).from(posts).where(inArray(posts.status, PUBLISHED_POST_STATUSES)),
    ]);

    return {
      platformCount: PLATFORM_COUNT,
      userCount,
      publishedCount,
    };
  },
  ["public-stats"],
  { revalidate: 300 }
);
