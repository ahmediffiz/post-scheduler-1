import { NextRequest, NextResponse } from "next/server";
import { refreshDueChannels } from "@/lib/token-refresh";

/**
 * Renews connected channels' access tokens ahead of expiry.
 *
 * Tokens used to be renewed only at publish time, which is too late for every
 * Meta-family platform: a Threads or Facebook token can only be exchanged
 * while it is still valid, so one that lapsed needs a full user reconnect. The
 * practical effect was channels silently dying ~60 days after they were
 * connected and only surfacing as a failed post.
 *
 * Run this daily — comfortably inside the 60-day Meta window, and often enough
 * that a transient failure gets several retries before anything expires.
 *
 * GET /api/cron/refresh-tokens
 * Auth: `Authorization: Bearer <CRON_SECRET>` (what Vercel Cron sends) or
 * `?key=<CRON_SECRET>` for external callers.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  // Unlike the older cron routes this fails closed: without a configured
  // secret the endpoint stays shut rather than running unauthenticated.
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured" },
      { status: 503 }
    );
  }

  const key = req.nextUrl.searchParams.get("key");
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}` && key !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await refreshDueChannels();
    return NextResponse.json({
      ok: true,
      ...summary,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Token refresh cron failed:", error);
    return NextResponse.json({ error: "Token refresh failed" }, { status: 500 });
  }
}
