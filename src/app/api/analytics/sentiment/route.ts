import { db } from "@/db";
import { sentimentLogs, posts } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { isAIConfigured } from "@/lib/ai";
import OpenAI from "openai";

export async function GET() {
  const all = await db.select().from(sentimentLogs).orderBy(desc(sentimentLogs.analyzedAt)).limit(50);
  return NextResponse.json(all);
}

/** Analyze sentiment of a post's engagement using AI */
export async function POST(req: NextRequest) {
  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add OPENAI_API_KEY." }, { status: 503 });
  }

  const { postId } = await req.json();
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{
      role: "system",
      content: `Analyze the sentiment of this social media post. Consider the tone, language, and likely audience reaction.
Return ONLY a JSON object: {"positive": 0-100, "negative": 0-100, "neutral": 0-100, "overallScore": -100 to 100, "topKeywords": ["word1","word2","word3"]}
positive+negative+neutral should sum to 100. overallScore: -100 (very negative) to 100 (very positive).`,
    }, {
      role: "user",
      content: post.content,
    }],
    max_tokens: 200,
    temperature: 0.3,
  });

  const text = res.choices[0]?.message?.content?.trim() || "{}";
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = { positive: 50, negative: 10, neutral: 40, overallScore: 40, topKeywords: [] }; }

  const [log] = await db.insert(sentimentLogs).values({
    postId,
    platform: post.platforms[0] || "unknown",
    positive: parsed.positive || 0,
    negative: parsed.negative || 0,
    neutral: parsed.neutral || 0,
    overallScore: parsed.overallScore || 0,
    topKeywords: parsed.topKeywords || [],
  }).returning();

  return NextResponse.json(log);
}
