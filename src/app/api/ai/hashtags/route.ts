import { NextRequest, NextResponse } from "next/server";
import { requireAiAccess } from "@/lib/ai-guard";
import { aiErrorResponse } from "@/lib/ai-errors";
import { suggestHashtags, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const auth = await requireAiAccess(req);
  if (auth instanceof NextResponse) return auth;

  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { content, count } = await req.json();
    if (!content) return NextResponse.json({ error: "Content required" }, { status: 400 });
    const hashtags = await suggestHashtags(content, count || 10);
    return NextResponse.json({ hashtags });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
