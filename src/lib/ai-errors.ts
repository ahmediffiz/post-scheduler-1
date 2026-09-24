import { NextResponse } from "next/server";
import { AIError, AI_FAILED_MESSAGE } from "@/lib/ai";

/**
 * Turn anything thrown by an AI feature into a JSON response that is safe to
 * show in the UI. Raw provider errors (which can be a JSON blob) are logged
 * server-side only. "Busy" → 503 so clients can tell it's temporary.
 */
export function aiErrorResponse(error: unknown): NextResponse {
  if (error instanceof AIError) {
    return NextResponse.json({ error: error.message }, { status: error.busy ? 503 : 500 });
  }
  console.error("[AI] unexpected error:", error);
  return NextResponse.json({ error: AI_FAILED_MESSAGE }, { status: 500 });
}
