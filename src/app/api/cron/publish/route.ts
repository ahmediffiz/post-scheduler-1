import { NextRequest, NextResponse } from "next/server";
import { processScheduledPosts } from "@/lib/scheduler";

/**
 * Cron endpoint to process scheduled posts. Triggered every 5 minutes by
 * the `crons` entry in vercel.json. Also callable from an external cron
 * service (e.g. cron-job.org) via ?key=, for accounts on Vercel's Hobby
 * plan where built-in cron is capped at once/day.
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
