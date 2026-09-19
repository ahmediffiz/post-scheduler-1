import { NextRequest, NextResponse } from "next/server";
import { generatePlatformVariants, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { content, platforms } = await req.json();
    if (!content || !platforms) return NextResponse.json({ error: "Content and platforms required" }, { status: 400 });
    const variants = await generatePlatformVariants(content, platforms);
    return NextResponse.json({ variants });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed" }, { status: 500 });
  }
}
