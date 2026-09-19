import { NextRequest, NextResponse } from "next/server";
import { suggestHashtags, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { content, count } = await req.json();
    if (!content) return NextResponse.json({ error: "Content required" }, { status: 400 });
    const hashtags = await suggestHashtags(content, count || 10);
    return NextResponse.json({ hashtags });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed" }, { status: 500 });
  }
}
