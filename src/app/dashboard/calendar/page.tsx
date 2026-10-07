import { db } from "@/db";
import { posts } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { getPlatformStates } from "@/lib/publish-results";
import CalendarClient from "@/components/dashboard/CalendarClient";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const user = await requireUser();
  const ownerId = await getAccountOwnerId(user.id);
  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, ownerId))
    .orderBy(desc(posts.createdAt));

  const platformStates = await getPlatformStates(allPosts);

  const serialized = allPosts.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    platformStates: platformStates.get(p.id) ?? [],
  }));

  return <CalendarClient posts={serialized} />;
}
