import { db } from "@/db";
import { posts } from "@/db/schema";
import { desc, eq, and, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import QueueClient from "@/components/dashboard/QueueClient";

export const dynamic = "force-dynamic";

export default async function QueuePage() {
  const user = await requireUser();
  const ownerId = await getAccountOwnerId(user.id);
  const all = await db.select().from(posts)
    .where(and(eq(posts.userId, ownerId), inArray(posts.status, ["scheduled", "draft", "failed", "published"])))
    .orderBy(desc(posts.createdAt));

  const serialized = all.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms, queueOrder: p.queueOrder,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    publishError: p.publishError,
    publishedIds: p.publishedIds as Record<string, string>,
  }));

  return <QueueClient posts={serialized} />;
}
