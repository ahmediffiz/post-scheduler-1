import { NextRequest, NextResponse } from "next/server";
import { requireAiAccess } from "@/lib/ai-guard";
import { aiErrorResponse } from "@/lib/ai-errors";
import { generatePlatformVariants, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const auth = await requireAiAccess(req);
  if (auth instanceof NextResponse) return auth;

  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { content, platforms } = await req.json();
    if (!content || !platforms) return NextResponse.json({ error: "Content and platforms required" }, { status: 400 });
    const variants = await generatePlatformVariants(content, platforms);
    return NextResponse.json({ variants });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
