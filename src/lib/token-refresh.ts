/**
 * Per-platform access-token renewal.
 *
 * `getValidAccessToken` in social-auth.ts used to be the only thing that ever
 * renewed a token, and it did so with a single generic OAuth2
 * `grant_type=refresh_token` call made lazily at publish time. That failed two
 * ways at once:
 *
 *   1. Meta-family platforms (Threads, Facebook, Instagram) do not implement
 *      the refresh_token grant and never issue a refresh token at all, so the
 *      `if (!channel.refreshToken) return` guard meant their tokens were
 *      *never* renewed — they simply died 60 days after connecting.
 *   2. Renewing lazily is too late. A Meta token can only be exchanged while
 *      it is still valid; once it lapses the only way back is a full reconnect
 *      by the user. By the time a scheduled post notices, it is unfixable.
 *
 * So renewal lives here, is strategy-based per platform, and is driven ahead
 * of expiry by /api/cron/refresh-tokens. Publish-time renewal still runs as a
 * backstop.
 */

import { db } from "@/db";
import { channels } from "@/db/schema";
import { and, eq, isNotNull, isNull, lt, or } from "drizzle-orm";
import { getPlatformOAuthConfig } from "./social-auth";
import { GRAPH_BASE_URL } from "./meta-graph";
import { decryptSecret, encryptSecret } from "./crypto";

/** Renew once the token is inside this window, so a failure still leaves room to retry. */
export const REFRESH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * How each platform renews a token.
 *
 * - `oauth2`      — standard `grant_type=refresh_token`.
 * - `threads`     — Threads' own `th_refresh_token` self-exchange.
 * - `meta`        — Facebook/Instagram `fb_exchange_token` self-exchange.
 * - `none`        — token does not expire, or the platform is handled
 *                   elsewhere (Bluesky sessions, Telegram/Discord bot tokens).
 */
const STRATEGY: Record<string, "oauth2" | "threads" | "meta" | "none"> = {
  twitter: "oauth2",
  linkedin: "oauth2",
  youtube: "oauth2",
  pinterest: "oauth2",
  reddit: "oauth2",
  discord: "oauth2",
  tiktok: "oauth2",
  threads: "threads",
  facebook: "meta",
  instagram: "meta",
  mastodon: "none", // Mastodon access tokens do not expire
  bluesky: "none", // app-password sessions, refreshed in bluesky.ts
  telegram: "none", // bot token, no per-user expiry
  medium: "none", // integration tokens are long-lived and non-refreshable
};

export function canRefresh(platform: string): boolean {
  return (STRATEGY[platform] ?? "none") !== "none";
}

/**
 * A refresh that failed. `permanent` means retrying will not help and the user
 * has to reconnect the channel — the caller flags it rather than retrying.
 */
export class TokenRefreshError extends Error {
  constructor(message: string, public permanent: boolean) {
    super(message);
    this.name = "TokenRefreshError";
  }
}

type RefreshedToken = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
};

/** Reads an error body without ever echoing the token or client secret back. */
async function readError(res: Response): Promise<string> {
  const raw = await res.text().catch(() => "");
  try {
    const body = JSON.parse(raw);
    return (
      body?.error?.message ||
      body?.error_description ||
      (typeof body?.error === "string" ? body.error : "") ||
      `HTTP ${res.status}`
    );
  } catch {
    return raw.slice(0, 200) || `HTTP ${res.status}`;
  }
}

/**
 * 400/401 from a token endpoint means the grant itself is dead (revoked,
 * expired, already rotated away). Anything else — 429, 5xx, a network blip —
 * is worth retrying on the next run.
 */
function isPermanent(status: number): boolean {
  return status === 400 || status === 401 || status === 403;
}

async function refreshOAuth2(
  platform: string,
  refreshToken: string
): Promise<RefreshedToken> {
  const config = getPlatformOAuthConfig(platform);
  if (!config?.tokenUrl || !config.clientId) {
    throw new TokenRefreshError(`${platform} is not configured for OAuth`, true);
  }

  const body: Record<string, string> = {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  };
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
  };

  // Mirrors the credential placement exchangeOAuthCode() uses — these
  // providers reject client credentials sent in the body.
  if (config.usePKCE || platform === "reddit" || platform === "pinterest") {
    headers.Authorization = `Basic ${Buffer.from(
      `${config.clientId}:${config.clientSecret}`
    ).toString("base64")}`;
    body.client_id = config.clientId;
  } else if (platform === "tiktok") {
    // TikTok names its credentials client_key/client_secret, not client_id.
    body.client_key = config.clientId;
    body.client_secret = config.clientSecret;
  } else {
    body.client_id = config.clientId;
    body.client_secret = config.clientSecret;
  }

  const res = await fetch(config.tokenUrl, {
    method: "POST",
    headers,
    body: new URLSearchParams(body),
  });

  if (!res.ok) {
    throw new TokenRefreshError(await readError(res), isPermanent(res.status));
  }

  const tokens = await res.json();
  if (!tokens.access_token) {
    throw new TokenRefreshError("Token endpoint returned no access_token", true);
  }

  return {
    accessToken: tokens.access_token,
    // X rotates the refresh token on every use and invalidates the old one,
    // but omits it on some responses. Falling back to the stored value keeps
    // a channel alive instead of nulling its only way back.
    refreshToken: tokens.refresh_token || refreshToken,
    expiresAt: tokens.expires_in
      ? new Date(Date.now() + tokens.expires_in * 1000)
      : null,
  };
}

/**
 * Threads long-lived tokens renew by presenting themselves. The token must
 * still be valid and at least 24 hours old; Meta issues no refresh token.
 */
async function refreshThreads(accessToken: string): Promise<RefreshedToken> {
  const url = new URL("https://graph.threads.net/refresh_access_token");
  url.searchParams.set("grant_type", "th_refresh_token");
  url.searchParams.set("access_token", accessToken);

  const res = await fetch(url);
  if (!res.ok) {
    throw new TokenRefreshError(await readError(res), isPermanent(res.status));
  }

  const tokens = await res.json();
  if (!tokens.access_token) {
    throw new TokenRefreshError("Threads returned no access_token", true);
  }

  return {
    accessToken: tokens.access_token,
    refreshToken: null,
    expiresAt: new Date(Date.now() + (tokens.expires_in || 5184000) * 1000),
  };
}

/**
 * Facebook/Instagram Page tokens renew via fb_exchange_token, which returns a
 * fresh 60-day token in exchange for a still-valid one.
 */
async function refreshMeta(
  platform: string,
  accessToken: string
): Promise<RefreshedToken> {
  const config = getPlatformOAuthConfig(platform);
  if (!config?.clientId || !config.clientSecret) {
    throw new TokenRefreshError(`${platform} is not configured`, true);
  }

  const url = new URL(`${GRAPH_BASE_URL}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("client_secret", config.clientSecret);
  url.searchParams.set("fb_exchange_token", accessToken);

  const res = await fetch(url);
  if (!res.ok) {
    throw new TokenRefreshError(await readError(res), isPermanent(res.status));
  }

  const tokens = await res.json();
  if (!tokens.access_token) {
    throw new TokenRefreshError(`${platform} returned no access_token`, true);
  }

  return {
    accessToken: tokens.access_token,
    refreshToken: null,
    expiresAt: new Date(Date.now() + (tokens.expires_in || 5184000) * 1000),
  };
}

type ChannelRow = typeof channels.$inferSelect;

/**
 * Renews one channel's token and persists the result.
 *
 * Writes the new token and the new refresh token together in a single UPDATE —
 * a rotated pair must never be split, or the next refresh presents a grant the
 * provider has already invalidated.
 *
 * Returns the usable access token. On permanent failure the channel is flagged
 * `needsReconnect` and the error is rethrown.
 */
export async function refreshChannelToken(channel: ChannelRow): Promise<string> {
  const strategy = STRATEGY[channel.platform] ?? "none";
  if (strategy === "none") {
    if (!channel.accessToken) {
      throw new TokenRefreshError(`${channel.platform} has no stored token`, true);
    }
    return channel.accessToken;
  }

  try {
    let result: RefreshedToken;

    if (strategy === "oauth2") {
      if (!channel.refreshToken) {
        throw new TokenRefreshError("No refresh token stored — reconnect required", true);
      }
      result = await refreshOAuth2(channel.platform, decryptSecret(channel.refreshToken));
    } else if (strategy === "threads") {
      if (!channel.accessToken) {
        throw new TokenRefreshError("No stored token to exchange", true);
      }
      result = await refreshThreads(decryptSecret(channel.accessToken));
    } else {
      if (!channel.accessToken) {
        throw new TokenRefreshError("No stored token to exchange", true);
      }
      result = await refreshMeta(channel.platform, decryptSecret(channel.accessToken));
    }

    // Facebook and Instagram publish with metadata.pageAccessToken, not the
    // accessToken column (meta-connect.ts writes the Page token to both).
    // Renewing only the column would leave publishing on the stale copy.
    const metadata =
      channel.metadata?.pageAccessToken
        ? { ...channel.metadata, pageAccessToken: encryptSecret(result.accessToken) }
        : channel.metadata;

    await db
      .update(channels)
      .set({
        accessToken: encryptSecret(result.accessToken),
        // channel.refreshToken is already ciphertext; only a freshly issued
        // one needs wrapping.
        refreshToken: result.refreshToken
          ? encryptSecret(result.refreshToken)
          : channel.refreshToken,
        tokenExpiresAt: result.expiresAt,
        metadata,
        needsReconnect: false,
        lastRefreshAt: new Date(),
        lastRefreshError: null,
      })
      .where(eq(channels.id, channel.id));

    return result.accessToken;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown refresh error";
    const permanent = err instanceof TokenRefreshError && err.permanent;

    await db
      .update(channels)
      .set({
        needsReconnect: permanent,
        lastRefreshAt: new Date(),
        lastRefreshError: message.slice(0, 500),
      })
      .where(eq(channels.id, channel.id));

    console.error(`${channel.platform} token refresh failed (channel ${channel.id}):`, message);
    throw err instanceof TokenRefreshError ? err : new TokenRefreshError(message, false);
  }
}

export type RefreshSummary = {
  checked: number;
  refreshed: number;
  failed: number;
  needsReconnect: number;
  results: Array<{
    channelId: number;
    platform: string;
    ok: boolean;
    permanent?: boolean;
    error?: string;
  }>;
};

/**
 * Renews every connected channel whose token expires inside REFRESH_WINDOW_MS,
 * plus any that have no recorded expiry (older rows predating this tracking).
 * Run daily — well inside the 60-day Meta window, and far enough ahead of a
 * 2-hour X token that a transient failure still gets several retries.
 */
export async function refreshDueChannels(): Promise<RefreshSummary> {
  const cutoff = new Date(Date.now() + REFRESH_WINDOW_MS);

  const due = await db
    .select()
    .from(channels)
    .where(
      and(
        eq(channels.connected, true),
        isNotNull(channels.accessToken),
        // Already flagged for reconnect: only the user can fix those, and
        // retrying a dead grant daily just burns rate limit.
        eq(channels.needsReconnect, false),
        // A null expiry means a row predating this tracking — refresh it once
        // so it gets a real expiry recorded.
        or(lt(channels.tokenExpiresAt, cutoff), isNull(channels.tokenExpiresAt))
      )
    );

  const refreshable = due.filter((c) => canRefresh(c.platform));

  const summary: RefreshSummary = {
    checked: refreshable.length,
    refreshed: 0,
    failed: 0,
    needsReconnect: 0,
    results: [],
  };

  for (const channel of refreshable) {
    try {
      await refreshChannelToken(channel);
      summary.refreshed++;
      summary.results.push({ channelId: channel.id, platform: channel.platform, ok: true });
    } catch (err) {
      const permanent = err instanceof TokenRefreshError && err.permanent;
      summary.failed++;
      if (permanent) summary.needsReconnect++;
      summary.results.push({
        channelId: channel.id,
        platform: channel.platform,
        ok: false,
        permanent,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return summary;
}
