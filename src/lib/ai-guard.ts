import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

/**
 * Auth + throttling for the /api/ai/* routes.
 *
 * Every AI route was anonymous, so anyone who found one could spend the
 * project's Gemini quota in a loop — no sign-in, no ceiling. They now require
 * a session or API key, and each account gets a per-minute cap.
 *
 * The counter is in-process, so on serverless each instance keeps its own
 * tally and the effective limit is per-instance rather than global. That is
 * the same trade the contact form makes; it stops runaway abuse without a
 * Redis dependency. Move to a shared store if the cap ever needs to be exact.
 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<number, number[]>();

function rateLimited(userId: number): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(userId, recent);
    return true;
  }
  recent.push(now);
  hits.set(userId, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return false;
}

/**
 * Returns the caller's id, or a ready-to-return 401/429.
 *
 *   const auth = await requireAiAccess(req);
 *   if (auth instanceof NextResponse) return auth;
 */
export async function requireAiAccess(req: {
  headers: { get(name: string): string | null };
}): Promise<{ userId: number } | NextResponse> {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  if (rateLimited(auth.userId)) {
    return NextResponse.json(
      { error: "Too many AI requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  return { userId: auth.userId };
}
