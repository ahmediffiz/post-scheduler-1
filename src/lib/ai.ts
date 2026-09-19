import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { PLATFORM_LIMITS } from "./platforms";

/** Gemini text model used for all AI features */
export const GEMINI_MODEL = "gemini-3.6-flash";

const NOT_CONFIGURED = "AI not configured. Add GEMINI_API_KEY to environment variables.";

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
}

/** Check if AI is configured */
export function isAIConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

/**
 * Single Gemini text-generation call. `messages` use OpenAI-style roles
 * ("assistant" is mapped to Gemini's "model"). Returns the trimmed text.
 */
export async function generateText(opts: {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  temperature: number;
}): Promise<string> {
  const client = getClient();
  if (!client) throw new Error(NOT_CONFIGURED);

  const res = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: opts.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    config: {
      systemInstruction: opts.system,
      maxOutputTokens: opts.maxTokens,
      temperature: opts.temperature,
      // Gemini 3.x uses thinkingLevel (thinkingBudget is the legacy 2.5 knob).
      // MINIMAL is the lowest level so the token budget goes to the visible answer.
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    },
  });

  return (res.text ?? "").trim();
}

/** Models sometimes wrap JSON in ```json fences; strip them before parsing */
export function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

/** Generate a social media post from a prompt */
export async function generatePost(
  prompt: string,
  platform: string,
  tone: string = "professional"
): Promise<string> {
  const limit = PLATFORM_LIMITS[platform]?.maxChars || 280;
  const platformName = PLATFORM_LIMITS[platform]?.label || platform;

  const text = await generateText({
    system: `You are a social media expert. Generate a single engaging ${platformName} post. 
Tone: ${tone}. Max ${limit} characters. 
Include relevant emojis. Do NOT use markdown formatting. 
Return ONLY the post text, nothing else.`,
    messages: [{ role: "user" as const, content: prompt }],
    maxTokens: 500,
    temperature: 0.8,
  });

  return text;
}

/** Generate platform-specific variants of a post */
export async function generatePlatformVariants(
  content: string,
  platforms: string[]
): Promise<Record<string, string>> {
  const platformDescriptions = platforms
    .map((p) => {
      const l = PLATFORM_LIMITS[p];
      return l ? `- ${l.label}: max ${l.maxChars} chars` : `- ${p}`;
    })
    .join("\n");

  const text = await generateText({
    system: `You are a social media expert. Rewrite the given post for each platform, respecting character limits and platform culture.
Platforms:
${platformDescriptions}

Return a valid JSON object where keys are platform names (lowercase) and values are the adapted post text.
Example: {"twitter": "...", "linkedin": "..."}
Return ONLY the JSON, no markdown.`,
    messages: [{ role: "user" as const, content }],
    maxTokens: 1500,
    temperature: 0.7,
  });

  try {
    return JSON.parse(stripCodeFences(text));
  } catch {
    return {};
  }
}

/** Generate hashtag suggestions */
export async function suggestHashtags(
  content: string,
  count: number = 10
): Promise<string[]> {
  const text = await generateText({
    system: `You are a social media hashtag expert. Suggest ${count} relevant, trending hashtags for the given post.
Mix popular and niche hashtags for maximum reach.
Return ONLY a JSON array of strings (without # prefix).
Example: ["socialmedia", "marketing", "growth"]`,
    messages: [{ role: "user" as const, content }],
    maxTokens: 300,
    temperature: 0.7,
  });

  try {
    return JSON.parse(stripCodeFences(text));
  } catch {
    return [];
  }
}

/** Enhance/improve a caption */
export async function enhanceCaption(
  content: string,
  action: "hook" | "engaging" | "cta" | "shorten" | "expand" | "professional" | "casual"
): Promise<string> {
  const instructions: Record<string, string> = {
    hook: "Add a powerful, attention-grabbing hook at the beginning.",
    engaging: "Make it more engaging, add emojis, and make people want to interact.",
    cta: "Add a compelling call-to-action at the end.",
    shorten: "Make it more concise while keeping the key message.",
    expand: "Expand with more detail, storytelling, and value.",
    professional: "Rewrite in a professional, business-appropriate tone.",
    casual: "Rewrite in a casual, friendly, conversational tone.",
  };

  const text = await generateText({
    system: `You are a social media copywriting expert. ${instructions[action]}
Return ONLY the improved post text. No markdown, no quotes, no explanations.`,
    messages: [{ role: "user" as const, content }],
    maxTokens: 600,
    temperature: 0.7,
  });

  return text || content;
}

/** Generate content ideas based on a topic/niche */
export async function generateContentIdeas(
  topic: string,
  count: number = 5
): Promise<Array<{ title: string; description: string; type: string }>> {
  const text = await generateText({
    system: `You are a social media content strategist. Generate ${count} unique content ideas for the given topic.
Return a JSON array of objects with: title (string), description (string, 1-2 sentences), type (one of: "text", "image", "video", "carousel", "poll", "thread").
Return ONLY the JSON array.`,
    messages: [{ role: "user" as const, content: `Topic: ${topic}` }],
    maxTokens: 800,
    temperature: 0.9,
  });

  try {
    return JSON.parse(stripCodeFences(text));
  } catch {
    return [];
  }
}

/** Suggest best times to post based on platform and audience */
export async function suggestBestTimes(
  platform: string,
  audience: string = "general"
): Promise<Array<{ day: string; time: string; reason: string }>> {
  const platformName = PLATFORM_LIMITS[platform]?.label || platform;

  const text = await generateText({
    system: `You are a social media analytics expert. Suggest the 5 best times to post on ${platformName} for a ${audience} audience.
Return a JSON array of objects with: day (e.g. "Monday"), time (e.g. "9:00 AM EST"), reason (brief explanation).
Return ONLY the JSON array.`,
    messages: [{ role: "user" as const, content: `Platform: ${platformName}, Audience: ${audience}` }],
    maxTokens: 500,
    temperature: 0.6,
  });

  try {
    return JSON.parse(stripCodeFences(text));
  } catch {
    return [];
  }
}

/** AI chat assistant — conversational post creation */
export async function chatAssistant(
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Promise<string> {
  const text = await generateText({
    system: `You are Scheduliz AI — a helpful social media assistant. You help users:
- Draft and refine social media posts
- Suggest hashtags, hooks, and CTAs
- Create platform-specific content variants
- Give social media strategy advice
- Generate content ideas

Be concise, friendly, and actionable. Use emojis sparingly. 
When generating posts, format them clearly so users can copy them.
If asked to create a post, provide it ready to use.`,
    messages: messages,
    maxTokens: 800,
    temperature: 0.7,
  });

  return text || "Sorry, I couldn't generate a response.";
}
