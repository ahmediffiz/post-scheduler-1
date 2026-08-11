import { NextRequest, NextResponse } from "next/server";
import { processScheduledPosts } from "@/lib/scheduler";

/**
 * Cron endpoint to process scheduled posts.
 * Call this every minute via external cron (e.g., Vercel Cron, cron-job.org, or a simple setInterval).
 * 
 * GET /api/cron/publish
 * Optional: ?key=YOUR_CRON_SECRET for security
 */
export async function GET(req: NextRequest) {
  // Optional: verify cron secret
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const key = req.nextUrl.searchParams.get("key");
    if (key !== cronSecret) {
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
