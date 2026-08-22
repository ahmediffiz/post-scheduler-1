import { db } from "@/db";
import { posts } from "@/db/schema";
import { asc, inArray, eq, and } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import QueueClient from "@/components/dashboard/QueueClient";

export const dynamic = "force-dynamic";

export default async function QueuePage() {
  const user = await requireUser();
  const queued = await db.select().from(posts)
    .where(and(eq(posts.userId, user.id), inArray(posts.status, ["scheduled", "draft", "failed"])))
    .orderBy(asc(posts.queueOrder), asc(posts.scheduledAt));

  const serialized = queued.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms, queueOrder: p.queueOrder,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    publishError: p.publishError,
  }));

  return <QueueClient posts={serialized} />;
}
