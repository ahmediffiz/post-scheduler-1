import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import ChannelsClient from "@/components/dashboard/ChannelsClient";

export const dynamic = "force-dynamic";

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const ownerId = await getAccountOwnerId(user.id);
  const allChannels = await db
    .select()
    .from(channels)
    .where(eq(channels.userId, ownerId));

  const serialized = allChannels.map((c) => ({
    id: c.id, platform: c.platform, name: c.name, handle: c.handle,
    avatarUrl: c.avatarUrl, connected: c.connected, followers: c.followers,
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <ChannelsClient
      channels={serialized}
      successMessage={params.success ? `${params.success.replace(/_/g, " ")}` : undefined}
      errorMessage={params.error ? `Connection failed: ${params.error.replace(/_/g, " ")}` : undefined}
    />
  );
}
