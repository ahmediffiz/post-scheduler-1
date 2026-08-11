import { NextRequest, NextResponse } from "next/server";
import { generatePost, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add OPENAI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { prompt, platform, tone } = await req.json();
    if (!prompt) return NextResponse.json({ error: "Prompt required" }, { status: 400 });
    const content = await generatePost(prompt, platform || "twitter", tone || "professional");
    return NextResponse.json({ content });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Generation failed" }, { status: 500 });
  }
}
