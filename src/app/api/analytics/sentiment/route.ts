import { db } from "@/db";
import { sentimentLogs, posts } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";
import { requireAiAccess } from "@/lib/ai-guard";
import { isAIConfigured, generateText, stripCodeFences } from "@/lib/ai";
import { aiErrorResponse } from "@/lib/ai-errors";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  // sentimentLogs has no owner column of its own, so ownership comes from the
  // post it analyses. Without the join this returned every account's logs.
  const all = await db
    .select({
      id: sentimentLogs.id,
      postId: sentimentLogs.postId,
      platform: sentimentLogs.platform,
      positive: sentimentLogs.positive,
      negative: sentimentLogs.negative,
      neutral: sentimentLogs.neutral,
      overallScore: sentimentLogs.overallScore,
      topKeywords: sentimentLogs.topKeywords,
      analyzedAt: sentimentLogs.analyzedAt,
    })
    .from(sentimentLogs)
    .innerJoin(posts, eq(sentimentLogs.postId, posts.id))
    .where(eq(posts.userId, auth.ownerId))
    .orderBy(desc(sentimentLogs.analyzedAt))
    .limit(50);
  return NextResponse.json(all);
}

/** Analyze sentiment of a post's engagement using AI */
export async function POST(req: NextRequest) {
  const auth = await requireAiAccess(req);
  if (auth instanceof NextResponse) return auth;

  const owner = await requireOwner(req);
  if (owner instanceof NextResponse) return owner;

  if (!isAIConfigured()) {
    return NextResponse.json({ error: "AI not configured. Add GEMINI_API_KEY." }, { status: 503 });
  }

  const { postId } = await req.json();
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const [post] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, owner.ownerId)))
    .limit(1);
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  let text: string;
  try {
    text = await generateText({
      system: `Analyze the sentiment of this social media post. Consider the tone, language, and likely audience reaction.
  Return ONLY a JSON object: {"positive": 0-100, "negative": 0-100, "neutral": 0-100, "overallScore": -100 to 100, "topKeywords": ["word1","word2","word3"]}
  positive+negative+neutral should sum to 100. overallScore: -100 (very negative) to 100 (very positive).`,
      messages: [{ role: "user", content: post.content }],
      maxTokens: 200,
      temperature: 0.3,
    });
  } catch (error) {
    return aiErrorResponse(error);
  }
  let parsed;
  try { parsed = JSON.parse(stripCodeFences(text || "{}")); } catch { parsed = { positive: 50, negative: 10, neutral: 40, overallScore: 40, topKeywords: [] }; }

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
