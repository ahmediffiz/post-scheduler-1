import { NextRequest } from "next/server";

/**
 * Canonical public URL of the app. OAuth providers (Discord, X/Twitter,
 * Mastodon, etc.) require the redirect_uri sent during authorization to
 * exactly match one pre-registered in their app settings — deriving it from
 * the incoming request's Host header is unsafe because the app can be
 * reached via multiple hosts (apex domain, www, preview/staging domains),
 * which silently changes the redirect_uri per-request and breaks OAuth.
 * Set APP_URL to override (e.g. for a staging environment); otherwise this
 * always resolves to the production domain, except on localhost.
 */
const PRODUCTION_APP_URL = "https://www.scheduliz.com";

export function getAppBaseUrl(req: NextRequest): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
    return `http://${host}`;
  }

  return PRODUCTION_APP_URL;
}
