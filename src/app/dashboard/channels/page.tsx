import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import ChannelsClient from "@/components/dashboard/ChannelsClient";
import {
  metaChannelNeedsReconnect,
  NO_FACEBOOK_PAGE_MESSAGE,
  NO_INSTAGRAM_ACCOUNT_MESSAGE,
} from "@/lib/meta-graph";

// Connect failures with a specific fix get their own message instead of
// the generic "Connection failed: <code>".
const ERROR_MESSAGES: Record<string, string> = {
  facebook_no_page: NO_FACEBOOK_PAGE_MESSAGE,
  instagram_no_page: NO_FACEBOOK_PAGE_MESSAGE,
  instagram_no_account: NO_INSTAGRAM_ACCOUNT_MESSAGE,
};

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
    // Two independent reasons a channel needs attention: Meta metadata that
    // never arrived (no Page shared at connect), or a token the refresh job
    // could not renew. Either one means publishing will fail.
    needsReconnect:
      c.connected &&
      (c.needsReconnect || metaChannelNeedsReconnect(c.platform, c.metadata)),
    reconnectReason: c.needsReconnect ? c.lastRefreshError : null,
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <ChannelsClient
      channels={serialized}
      successMessage={params.success ? `${params.success.replace(/_/g, " ")}` : undefined}
      errorMessage={
        params.error
          ? ERROR_MESSAGES[params.error] ?? `Connection failed: ${params.error.replace(/_/g, " ")}`
          : undefined
      }
    />
  );
}
