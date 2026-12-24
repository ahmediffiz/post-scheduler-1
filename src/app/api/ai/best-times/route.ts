import { NextRequest, NextResponse } from "next/server";
import { requireAiAccess } from "@/lib/ai-guard";
import { aiErrorResponse } from "@/lib/ai-errors";
import { suggestBestTimes, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const auth = await requireAiAccess(req);
  if (auth instanceof NextResponse) return auth;

  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { platform, audience } = await req.json();
    if (!platform) return NextResponse.json({ error: "Platform required" }, { status: 400 });
    const times = await suggestBestTimes(platform, audience || "general");
    return NextResponse.json({ times });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
