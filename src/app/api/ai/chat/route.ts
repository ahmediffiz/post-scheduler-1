import { NextRequest, NextResponse } from "next/server";
import { requireAiAccess } from "@/lib/ai-guard";
import { aiErrorResponse } from "@/lib/ai-errors";
import { chatAssistant, isAIConfigured } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const auth = await requireAiAccess(req);
  if (auth instanceof NextResponse) return auth;

  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY to environment variables." }, { status: 503 });
  }
  try {
    const { messages } = await req.json();
    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages array required" }, { status: 400 });
    }
    const reply = await chatAssistant(messages);
    return NextResponse.json({ reply });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
