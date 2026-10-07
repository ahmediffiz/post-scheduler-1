import { db } from "@/db";
import { posts } from "@/db/schema";
import { desc, eq, and, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { getPlatformStates } from "@/lib/publish-results";
import QueueClient from "@/components/dashboard/QueueClient";

export const dynamic = "force-dynamic";

const TABS = ["all", "scheduled", "published", "failed", "draft"] as const;

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireUser();
  const ownerId = await getAccountOwnerId(user.id);
  const { status } = await searchParams;
  const all = await db.select().from(posts)
    .where(and(
      eq(posts.userId, ownerId),
      inArray(posts.status, ["scheduled", "draft", "failed", "partially_failed", "published"])
    ))
    .orderBy(desc(posts.createdAt));

  const platformStates = await getPlatformStates(all);

  const serialized = all.map((p) => ({
    id: p.id, content: p.content, status: p.status,
    platforms: p.platforms, queueOrder: p.queueOrder,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    platformStates: platformStates.get(p.id) ?? [],
  }));

  const initialTab = TABS.find((t) => t === status) ?? "all";

  return <QueueClient posts={serialized} initialTab={initialTab} />;
}
