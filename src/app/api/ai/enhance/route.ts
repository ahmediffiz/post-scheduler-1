import { NextRequest, NextResponse } from "next/server";
import { requireAiAccess } from "@/lib/ai-guard";
import { aiErrorResponse } from "@/lib/ai-errors";
import { enhanceCaption, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const auth = await requireAiAccess(req);
  if (auth instanceof NextResponse) return auth;

  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { content, action } = await req.json();
    if (!content || !action) return NextResponse.json({ error: "Content and action required" }, { status: 400 });
    const enhanced = await enhanceCaption(content, action);
    return NextResponse.json({ content: enhanced });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
