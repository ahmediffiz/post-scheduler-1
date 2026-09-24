import { NextRequest, NextResponse } from "next/server";
import { aiErrorResponse } from "@/lib/ai-errors";
import { generateContentIdeas, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { topic, count } = await req.json();
    if (!topic) return NextResponse.json({ error: "Topic required" }, { status: 400 });
    const ideas = await generateContentIdeas(topic, count || 5);
    return NextResponse.json({ ideas });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
