import crypto from "crypto";
import { db } from "@/db";
import { channels, oauthStates } from "@/db/schema";
import { eq, and } from "drizzle-orm";

/**
 * Centralized multi-platform OAuth configuration.
 * Each platform reads its Client ID / Secret from env vars.
 */

export interface PlatformOAuthConfig {
  clientId: string;
  clientSecret: string;
  authUrl: string;
  tokenUrl: string;
  scopes: string;
  userInfoUrl: string;
  /** Whether this platform uses PKCE (Twitter/X) */
  usePKCE: boolean;
  /** Whether this platform uses bot token (Discord, Telegram) instead of OAuth */
  useBotToken: boolean;
}

function env(key: string): string {
  return process.env[key] || "";
}

export function getPlatformOAuthConfig(platform: string): PlatformOAuthConfig | null {
  const configs: Record<string, PlatformOAuthConfig> = {
    twitter: {
      clientId: env("TWITTER_CLIENT_ID"),
      clientSecret: env("TWITTER_CLIENT_SECRET"),
      authUrl: "https://twitter.com/i/oauth2/authorize",
      tokenUrl: "https://api.x.com/2/oauth2/token",
      scopes: "tweet.read tweet.write users.read offline.access",
      userInfoUrl: "https://api.x.com/2/users/me",
      usePKCE: true,
      useBotToken: false,
    },
    youtube: {
      clientId: env("YOUTUBE_CLIENT_ID"),
      clientSecret: env("YOUTUBE_CLIENT_SECRET"),
      authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      scopes: "https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/userinfo.profile",
      userInfoUrl: "https://www.googleapis.com/oauth2/v2/userinfo",
      usePKCE: false,
      useBotToken: false,
    },
    linkedin: {
      clientId: env("LINKEDIN_CLIENT_ID"),
      clientSecret: env("LINKEDIN_CLIENT_SECRET"),
      authUrl: "https://www.linkedin.com/oauth/v2/authorization",
      tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
      scopes: "openid profile email w_member_social",
      userInfoUrl: "https://api.linkedin.com/v2/userinfo",
      usePKCE: false,
      useBotToken: false,
    },
    facebook: {
      clientId: env("FACEBOOK_CLIENT_ID"),
      clientSecret: env("FACEBOOK_CLIENT_SECRET"),
      authUrl: "https://www.facebook.com/v19.0/dialog/oauth",
      tokenUrl: "https://graph.facebook.com/v19.0/oauth/access_token",
      scopes: "pages_manage_posts,pages_read_engagement,pages_show_list,public_profile",
      userInfoUrl: "https://graph.facebook.com/me?fields=id,name,picture",
      usePKCE: false,
      useBotToken: false,
    },
    instagram: {
      clientId: env("INSTAGRAM_CLIENT_ID"),
      clientSecret: env("INSTAGRAM_CLIENT_SECRET"),
      authUrl: "https://www.facebook.com/v19.0/dialog/oauth",
      tokenUrl: "https://graph.facebook.com/v19.0/oauth/access_token",
      scopes: "instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement",
      userInfoUrl: "https://graph.facebook.com/me?fields=id,name",
      usePKCE: false,
      useBotToken: false,
    },
    tiktok: {
      clientId: env("TIKTOK_CLIENT_ID"),
      clientSecret: env("TIKTOK_CLIENT_SECRET"),
      authUrl: "https://www.tiktok.com/v2/auth/authorize/",
      tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
      scopes: "user.info.basic,video.publish,video.upload",
      userInfoUrl: "https://open.tiktokapis.com/v2/user/info/",
      usePKCE: true,
      useBotToken: false,
    },
    pinterest: {
      clientId: env("PINTEREST_CLIENT_ID"),
      clientSecret: env("PINTEREST_CLIENT_SECRET"),
      authUrl: "https://www.pinterest.com/oauth/",
      tokenUrl: "https://api.pinterest.com/v5/oauth/token",
      scopes: "boards:read,pins:read,pins:write,user_accounts:read",
      userInfoUrl: "https://api.pinterest.com/v5/user_account",
      usePKCE: false,
      useBotToken: false,
    },
    reddit: {
      clientId: env("REDDIT_CLIENT_ID"),
      clientSecret: env("REDDIT_CLIENT_SECRET"),
      authUrl: "https://www.reddit.com/api/v1/authorize",
      tokenUrl: "https://www.reddit.com/api/v1/access_token",
      scopes: "identity submit read",
      userInfoUrl: "https://oauth.reddit.com/api/v1/me",
      usePKCE: false,
      useBotToken: false,
    },
    discord: {
      clientId: env("DISCORD_CLIENT_ID"),
      clientSecret: env("DISCORD_CLIENT_SECRET"),
      authUrl: "https://discord.com/oauth2/authorize",
      tokenUrl: "https://discord.com/api/oauth2/token",
      scopes: "identify guilds webhook.incoming",
      userInfoUrl: "https://discord.com/api/users/@me",
      usePKCE: false,
      useBotToken: !!env("DISCORD_BOT_TOKEN"),
    },
    mastodon: {
      clientId: env("MASTODON_CLIENT_ID"),
      clientSecret: env("MASTODON_CLIENT_SECRET"),
      authUrl: `https://${env("MASTODON_INSTANCE") || "mastodon.social"}/oauth/authorize`,
      tokenUrl: `https://${env("MASTODON_INSTANCE") || "mastodon.social"}/oauth/token`,
      scopes: "read write",
      userInfoUrl: `https://${env("MASTODON_INSTANCE") || "mastodon.social"}/api/v1/accounts/verify_credentials`,
      usePKCE: false,
      useBotToken: false,
    },
    bluesky: {
      clientId: "",
      clientSecret: "",
      authUrl: "",
      tokenUrl: "",
      scopes: "",
      userInfoUrl: "",
      usePKCE: false,
      useBotToken: true, // Bluesky uses app passwords, not OAuth
    },
    telegram: {
      clientId: "",
      clientSecret: "",
      authUrl: "",
      tokenUrl: "",
      scopes: "",
      userInfoUrl: "",
      usePKCE: false,
      useBotToken: true, // Telegram uses Bot Token
    },
    medium: {
      clientId: env("MEDIUM_CLIENT_ID"),
      clientSecret: env("MEDIUM_CLIENT_SECRET"),
      authUrl: "https://medium.com/m/oauth/authorize",
      tokenUrl: "https://api.medium.com/v1/tokens",
      scopes: "basicProfile,publishPost",
      userInfoUrl: "https://api.medium.com/v1/me",
      usePKCE: false,
      useBotToken: false,
    },
    threads: {
      clientId: env("THREADS_CLIENT_ID"),
      clientSecret: env("THREADS_CLIENT_SECRET"),
      authUrl: "https://threads.net/oauth/authorize",
      tokenUrl: "https://graph.threads.net/oauth/access_token",
      scopes: "threads_basic,threads_content_publish",
      userInfoUrl: "https://graph.threads.net/v1.0/me?fields=id,username",
      usePKCE: false,
      useBotToken: false,
    },
  };

  return configs[platform] || null;
}

/** Check if a platform has its credentials configured */
export function isPlatformConfigured(platform: string): boolean {
  const config = getPlatformOAuthConfig(platform);
  if (!config) return false;
  // Bot token platforms
  if (platform === "telegram") return !!env("TELEGRAM_BOT_TOKEN");
  if (platform === "bluesky") return !!env("BLUESKY_IDENTIFIER") && !!env("BLUESKY_APP_PASSWORD");
  if (platform === "discord" && config.useBotToken) return !!env("DISCORD_BOT_TOKEN");
  // OAuth platforms
  return !!config.clientId && !!config.clientSecret;
}

/** Generate PKCE pair */
function generatePKCE() {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

/** Build the OAuth authorize URL for any platform */
export async function getOAuthAuthorizeUrl(
  platform: string,
  userId: number,
  redirectUri: string
): Promise<string> {
  const config = getPlatformOAuthConfig(platform);
  if (!config || !config.clientId) throw new Error(`${platform} OAuth not configured`);

  const state = crypto.randomBytes(16).toString("hex");
  let codeVerifier = "";

  if (config.usePKCE) {
    const pkce = generatePKCE();
    codeVerifier = pkce.verifier;
    // Store state + verifier
    await db.insert(oauthStates).values({ state, codeVerifier, userId, platform });

    const url = new URL(config.authUrl);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", config.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", config.scopes);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", pkce.challenge);
    url.searchParams.set("code_challenge_method", "S256");
    return url.toString();
  }

  // Standard OAuth 2.0
  await db.insert(oauthStates).values({ state, codeVerifier: "", userId, platform });

  const url = new URL(config.authUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", config.scopes);
  url.searchParams.set("state", state);
  // Reddit requires duration
  if (platform === "reddit") url.searchParams.set("duration", "permanent");
  return url.toString();
}

/** Exchange an authorization code for tokens (works for all OAuth platforms) */
export async function exchangeOAuthCode(
  platform: string,
  code: string,
  state: string,
  redirectUri: string
): Promise<{ userId: number }> {
  const config = getPlatformOAuthConfig(platform);
  if (!config) throw new Error(`${platform} not configured`);

  // Look up stored state
  const [oauthState] = await db.select().from(oauthStates).where(eq(oauthStates.state, state)).limit(1);
  if (!oauthState) throw new Error("Invalid OAuth state");

  // Exchange code for token
  const tokenBody: Record<string, string> = {
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
  };

  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };

  if (config.usePKCE) {
    tokenBody.client_id = config.clientId;
    tokenBody.code_verifier = oauthState.codeVerifier;
    headers.Authorization = `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`;
  } else if (platform === "reddit") {
    headers.Authorization = `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`;
  } else {
    tokenBody.client_id = config.clientId;
    tokenBody.client_secret = config.clientSecret;
  }

  const tokenRes = await fetch(config.tokenUrl, {
    method: "POST",
    headers,
    body: new URLSearchParams(tokenBody),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    console.error(`${platform} token exchange failed:`, err);
    throw new Error(`${platform} token exchange failed`);
  }

  const tokens = await tokenRes.json();
  const accessToken = tokens.access_token;
  const refreshToken = tokens.refresh_token || null;
  const expiresIn = tokens.expires_in || 7200;

  // Fetch user profile
  let userName = platform;
  let userHandle = `@${platform}_user`;
  let platformUserId = "";

  if (config.userInfoUrl) {
    try {
      const meRes = await fetch(config.userInfoUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (meRes.ok) {
        const me = await meRes.json();
        // Each platform returns different shapes
        if (platform === "twitter") {
          userName = me.data?.name || platform;
          userHandle = `@${me.data?.username || "user"}`;
          platformUserId = me.data?.id || "";
        } else if (platform === "youtube" || platform === "facebook" || platform === "instagram") {
          userName = me.name || platform;
          userHandle = me.email || `@${me.id}`;
          platformUserId = me.id || "";
        } else if (platform === "linkedin") {
          userName = me.name || platform;
          userHandle = me.email || `@${me.sub}`;
          platformUserId = me.sub || "";
        } else if (platform === "reddit") {
          userName = me.name || platform;
          userHandle = `u/${me.name}`;
          platformUserId = me.id || "";
        } else if (platform === "discord") {
          userName = me.global_name || me.username || platform;
          userHandle = `@${me.username}`;
          platformUserId = me.id || "";
        } else if (platform === "mastodon") {
          userName = me.display_name || me.username || platform;
          userHandle = `@${me.username}`;
          platformUserId = me.id || "";
        } else if (platform === "pinterest") {
          userName = me.username || platform;
          userHandle = `@${me.username}`;
          platformUserId = me.username || "";
        } else if (platform === "tiktok") {
          const u = me.data?.user;
          userName = u?.display_name || platform;
          userHandle = `@${u?.username || "user"}`;
          platformUserId = u?.open_id || "";
        } else if (platform === "medium") {
          const u = me.data;
          userName = u?.name || platform;
          userHandle = `@${u?.username || "user"}`;
          platformUserId = u?.id || "";
        } else if (platform === "threads") {
          userName = me.username || platform;
          userHandle = `@${me.username}`;
          platformUserId = me.id || "";
        } else {
          userName = me.name || me.username || me.display_name || platform;
          userHandle = `@${me.username || me.login || me.id || "user"}`;
          platformUserId = String(me.id || "");
        }
      }
    } catch (e) {
      console.error(`Failed to fetch ${platform} profile:`, e);
    }
  }

  // Upsert channel
  const existing = await db.select().from(channels).where(
    and(eq(channels.userId, oauthState.userId!), eq(channels.platform, platform), ...(platformUserId ? [eq(channels.platformUserId, platformUserId)] : []))
  ).limit(1);

  if (existing.length) {
    await db.update(channels).set({
      accessToken, refreshToken,
      tokenExpiresAt: new Date(Date.now() + expiresIn * 1000),
      connected: true, name: userName, handle: userHandle,
    }).where(eq(channels.id, existing[0].id));
  } else {
    await db.insert(channels).values({
      userId: oauthState.userId, platform, name: userName, handle: userHandle,
      platformUserId, accessToken, refreshToken,
      tokenExpiresAt: new Date(Date.now() + expiresIn * 1000),
      connected: true, followers: 0,
    });
  }

  // Clean up state
  await db.delete(oauthStates).where(eq(oauthStates.id, oauthState.id));

  return { userId: oauthState.userId! };
}
