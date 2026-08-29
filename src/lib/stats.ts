import { db } from "@/db";
import { users, posts } from "@/db/schema";
import { count, eq } from "drizzle-orm";
import { PLATFORM_LIMITS } from "@/lib/platforms";

/** Real, database-backed numbers for marketing pages — never hardcode growth stats. */
export async function getPublicStats() {
  const [[{ userCount }], [{ publishedCount }]] = await Promise.all([
    db.select({ userCount: count() }).from(users),
    db.select({ publishedCount: count() }).from(posts).where(eq(posts.status, "published")),
  ]);

  return {
    platformCount: Object.keys(PLATFORM_LIMITS).length,
    userCount,
    publishedCount,
  };
}
