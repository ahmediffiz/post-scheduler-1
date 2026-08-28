import { NextRequest, NextResponse } from "next/server";
import { processScheduledPosts } from "@/lib/scheduler";

/**
 * Cron endpoint to process scheduled posts. The `crons` entry in
 * vercel.json triggers this once/day as a fallback — Vercel's Hobby plan
 * caps built-in cron at once per day. For real-time scheduling, point a
 * free external cron service (e.g. cron-job.org) at this URL with ?key=
 * every 1–5 minutes instead.
 *
 * GET /api/cron/publish
 * Auth: either the `Authorization: Bearer <CRON_SECRET>` header Vercel
 * sends automatically for its own cron invocations, or a ?key= query param
 * for external callers.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const key = req.nextUrl.searchParams.get("key");
    const authHeader = req.headers.get("authorization");
    const validBearer = authHeader === `Bearer ${cronSecret}`;
    const validKey = key === cronSecret;
    if (!validBearer && !validKey) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await processScheduledPosts();
    return NextResponse.json({
      ok: true,
      processed: result.processed,
      results: result.results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Cron publish error:", error);
    return NextResponse.json(
      { error: "Cron processing failed" },
      { status: 500 }
    );
  }
}
