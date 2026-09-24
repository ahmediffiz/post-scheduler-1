import { NextRequest, NextResponse } from "next/server";
import { aiErrorResponse } from "@/lib/ai-errors";
import { generatePost, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { prompt, platform, tone } = await req.json();
    if (!prompt) return NextResponse.json({ error: "Prompt required" }, { status: 400 });
    const content = await generatePost(prompt, platform || "twitter", tone || "professional");
    return NextResponse.json({ content });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
