import { db } from "@/db";
import { posts } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import CalendarClient from "@/components/dashboard/CalendarClient";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const user = await requireUser();
  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, user.id))
    .orderBy(desc(posts.createdAt));

  const serialized = allPosts.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms, likes: p.likes, comments: p.comments,
    shares: p.shares, impressions: p.impressions,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
  }));

  return <CalendarClient posts={serialized} />;
}
