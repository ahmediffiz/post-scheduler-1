import { db } from "@/db";
import { channels, users } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { assertWithinLimit, PlanLimitError } from "@/lib/plans";
import { graphGet, NO_FACEBOOK_PAGE_MESSAGE, NO_INSTAGRAM_ACCOUNT_MESSAGE } from "@/lib/meta-graph";
import { encryptSecret } from "./crypto";

/** A connect failure with a stable code the channels page maps to a user-facing message. */
export class MetaConnectError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

interface MetaPage {
  id: string;
  name: string;
  access_token?: string;
  picture?: { data?: { url?: string } };
  instagram_business_account?: { id: string; username?: string; profile_picture_url?: string };
}

interface DebugTokenResponse {
  data?: {
    is_valid?: boolean;
    user_id?: string;
    granular_scopes?: { scope: string; target_ids?: string[] }[];
  };
}

const PAGE_SCOPES = new Set(["pages_show_list", "pages_manage_posts"]);
const PAGE_FIELDS = "id,name,access_token,picture,instagram_business_account{id,username,profile_picture_url}";

/**
 * Collects every Page the user shared with the app. /me/accounts alone is
 * unreliable — it can come back empty even when Pages were granted — so the
 * Page ids are read primarily from the token's granular scopes, with
 * /me/accounts merged in as a secondary source.
 */
async function discoverPages(userToken: string, appId: string, appSecret: string) {
  const debug = await graphGet<DebugTokenResponse>(
    "/debug_token",
    { input_token: userToken, access_token: `${appId}|${appSecret}` },
    "Facebook token inspection"
  );
  if (!debug.data?.is_valid) throw new Error("Facebook returned an invalid user token");

  const pageIds = new Set<string>();
  for (const grant of debug.data.granular_scopes || []) {
    if (PAGE_SCOPES.has(grant.scope)) grant.target_ids?.forEach((id) => pageIds.add(id));
  }

  try {
    const accounts = await graphGet<{ data?: { id: string }[] }>(
      "/me/accounts",
      { fields: "id", limit: "100", access_token: userToken },
      "Facebook Page listing"
    );
    accounts.data?.forEach((p) => pageIds.add(p.id));
  } catch (e) {
    console.warn("Facebook /me/accounts lookup failed:", e instanceof Error ? e.message : e);
  }

  // Page tokens fetched with a long-lived user token don't expire.
  const pages: MetaPage[] = [];
  for (const pageId of pageIds) {
    try {
      const page = await graphGet<MetaPage>(
        `/${pageId}`,
        { fields: PAGE_FIELDS, access_token: userToken },
        "Facebook Page lookup"
      );
      if (page.access_token) pages.push(page);
      else console.warn(`Facebook Page ${pageId} returned no Page access token — skipping`);
    } catch (e) {
      console.warn(`Skipping Facebook Page ${pageId}:`, e instanceof Error ? e.message : e);
    }
  }

  return { pages, fbUserId: debug.data.user_id };
}

interface ChannelAccount {
  platformUserId: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  pageAccessToken: string;
  metadata: Record<string, string>;
}

/**
 * Completes a Facebook or Instagram connect: upgrades the short-lived user
 * token, discovers the shared Pages (and their linked Instagram accounts),
 * and saves one channel per Page / Instagram account. Only the Page access
 * token is stored — publishing never uses the user token.
 */
export async function connectMetaAccounts(
  platform: "facebook" | "instagram",
  ownerId: number,
  shortLivedToken: string
): Promise<{ connected: number }> {
  const appId = process.env.FACEBOOK_CLIENT_ID || "";
  const appSecret = process.env.FACEBOOK_CLIENT_SECRET || "";

  const longLived = await graphGet<{ access_token: string }>(
    "/oauth/access_token",
    {
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: shortLivedToken,
    },
    "Facebook long-lived token exchange"
  );

  const { pages, fbUserId } = await discoverPages(longLived.access_token, appId, appSecret);
  if (!pages.length) {
    throw new MetaConnectError(`${platform}_no_page`, NO_FACEBOOK_PAGE_MESSAGE);
  }

  const accounts: ChannelAccount[] = [];
  if (platform === "facebook") {
    for (const page of pages) {
      accounts.push({
        platformUserId: page.id,
        name: page.name,
        handle: `@${page.id}`,
        avatarUrl: page.picture?.data?.url || null,
        pageAccessToken: page.access_token!,
        metadata: { pageId: page.id, pageName: page.name, pageAccessToken: page.access_token! },
      });
    }
  } else {
    const seen = new Set<string>();
    for (const page of pages) {
      const ig = page.instagram_business_account;
      if (!ig || seen.has(ig.id)) continue;
      seen.add(ig.id);
      const username = ig.username || ig.id;
      accounts.push({
        platformUserId: ig.id,
        name: username,
        handle: `@${username}`,
        avatarUrl: ig.profile_picture_url || null,
        pageAccessToken: page.access_token!,
        metadata: {
          pageId: page.id,
          pageName: page.name,
          igUserId: ig.id,
          igUsername: username,
          pageAccessToken: page.access_token!,
        },
      });
    }
    if (!accounts.length) {
      throw new MetaConnectError("instagram_no_account", NO_INSTAGRAM_ACCOUNT_MESSAGE);
    }
  }

  // Rows from the old flow were keyed on the Facebook *user* id; the first
  // account adopts that row so reconnecting repairs it instead of leaving a
  // broken duplicate behind.
  let legacyRowId: number | null = null;
  if (fbUserId) {
    const [legacy] = await db.select({ id: channels.id }).from(channels).where(
      and(eq(channels.userId, ownerId), eq(channels.platform, platform), eq(channels.platformUserId, fbUserId))
    ).limit(1);
    legacyRowId = legacy?.id ?? null;
  }

  const [owner] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, ownerId)).limit(1);
  let connected = 0;

  for (const account of accounts) {
    const values = {
      name: account.name,
      handle: account.handle,
      avatarUrl: account.avatarUrl,
      platformUserId: account.platformUserId,
      accessToken: encryptSecret(account.pageAccessToken),
      refreshToken: null,
      tokenExpiresAt: null,
      connected: true,
      // metadata carries the Page token too (facebook.ts/instagram.ts read
      // it from there), so it has to be wrapped as well.
      metadata: {
        ...account.metadata,
        pageAccessToken: encryptSecret(account.metadata.pageAccessToken),
      },
    };

    const [existing] = await db.select({ id: channels.id }).from(channels).where(
      and(eq(channels.userId, ownerId), eq(channels.platform, platform), eq(channels.platformUserId, account.platformUserId))
    ).limit(1);
    const targetId = existing?.id ?? legacyRowId;

    if (targetId) {
      if (targetId === legacyRowId) legacyRowId = null;
      await db.update(channels).set(values).where(eq(channels.id, targetId));
      connected++;
      continue;
    }

    try {
      const current = await db.select({ id: channels.id }).from(channels).where(eq(channels.userId, ownerId));
      assertWithinLimit(owner?.plan || "starter", "channels", current.length, "connected channels");
    } catch (err) {
      if (!(err instanceof PlanLimitError)) throw err;
      // Keep whatever already fit; only fail outright if nothing could be saved.
      if (connected === 0) throw new Error("channel_limit_reached");
      break;
    }

    await db.insert(channels).values({ userId: ownerId, platform, followers: 0, ...values });
    connected++;
  }

  return { connected };
}
