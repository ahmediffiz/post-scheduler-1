import OpenAI from "openai";
import { PLATFORM_LIMITS } from "./platforms";

function getClient(): OpenAI | null {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

/** Check if AI is configured */
export function isAIConfigured(): boolean {
  return !!process.env.OPENAI_API_KEY;
}

/** Generate a social media post from a prompt */
export async function generatePost(
  prompt: string,
  platform: string,
  tone: string = "professional"
): Promise<string> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const limit = PLATFORM_LIMITS[platform]?.maxChars || 280;
  const platformName = PLATFORM_LIMITS[platform]?.label || platform;

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a social media expert. Generate a single engaging ${platformName} post. 
Tone: ${tone}. Max ${limit} characters. 
Include relevant emojis. Do NOT use markdown formatting. 
Return ONLY the post text, nothing else.`,
      },
      { role: "user", content: prompt },
    ],
    max_tokens: 500,
    temperature: 0.8,
  });

  return res.choices[0]?.message?.content?.trim() || "";
}

/** Generate platform-specific variants of a post */
export async function generatePlatformVariants(
  content: string,
  platforms: string[]
): Promise<Record<string, string>> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const platformDescriptions = platforms
    .map((p) => {
      const l = PLATFORM_LIMITS[p];
      return l ? `- ${l.label}: max ${l.maxChars} chars` : `- ${p}`;
    })
    .join("\n");

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a social media expert. Rewrite the given post for each platform, respecting character limits and platform culture.
Platforms:
${platformDescriptions}

Return a valid JSON object where keys are platform names (lowercase) and values are the adapted post text.
Example: {"twitter": "...", "linkedin": "..."}
Return ONLY the JSON, no markdown.`,
      },
      { role: "user", content },
    ],
    max_tokens: 1500,
    temperature: 0.7,
  });

  const text = res.choices[0]?.message?.content?.trim() || "{}";
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/** Generate hashtag suggestions */
export async function suggestHashtags(
  content: string,
  count: number = 10
): Promise<string[]> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a social media hashtag expert. Suggest ${count} relevant, trending hashtags for the given post.
Mix popular and niche hashtags for maximum reach.
Return ONLY a JSON array of strings (without # prefix).
Example: ["socialmedia", "marketing", "growth"]`,
      },
      { role: "user", content },
    ],
    max_tokens: 300,
    temperature: 0.7,
  });

  const text = res.choices[0]?.message?.content?.trim() || "[]";
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

/** Enhance/improve a caption */
export async function enhanceCaption(
  content: string,
  action: "hook" | "engaging" | "cta" | "shorten" | "expand" | "professional" | "casual"
): Promise<string> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const instructions: Record<string, string> = {
    hook: "Add a powerful, attention-grabbing hook at the beginning.",
    engaging: "Make it more engaging, add emojis, and make people want to interact.",
    cta: "Add a compelling call-to-action at the end.",
    shorten: "Make it more concise while keeping the key message.",
    expand: "Expand with more detail, storytelling, and value.",
    professional: "Rewrite in a professional, business-appropriate tone.",
    casual: "Rewrite in a casual, friendly, conversational tone.",
  };

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a social media copywriting expert. ${instructions[action]}
Return ONLY the improved post text. No markdown, no quotes, no explanations.`,
      },
      { role: "user", content },
    ],
    max_tokens: 600,
    temperature: 0.7,
  });

  return res.choices[0]?.message?.content?.trim() || content;
}

/** Generate content ideas based on a topic/niche */
export async function generateContentIdeas(
  topic: string,
  count: number = 5
): Promise<Array<{ title: string; description: string; type: string }>> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a social media content strategist. Generate ${count} unique content ideas for the given topic.
Return a JSON array of objects with: title (string), description (string, 1-2 sentences), type (one of: "text", "image", "video", "carousel", "poll", "thread").
Return ONLY the JSON array.`,
      },
      { role: "user", content: `Topic: ${topic}` },
    ],
    max_tokens: 800,
    temperature: 0.9,
  });

  const text = res.choices[0]?.message?.content?.trim() || "[]";
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

/** Suggest best times to post based on platform and audience */
export async function suggestBestTimes(
  platform: string,
  audience: string = "general"
): Promise<Array<{ day: string; time: string; reason: string }>> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const platformName = PLATFORM_LIMITS[platform]?.label || platform;

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a social media analytics expert. Suggest the 5 best times to post on ${platformName} for a ${audience} audience.
Return a JSON array of objects with: day (e.g. "Monday"), time (e.g. "9:00 AM EST"), reason (brief explanation).
Return ONLY the JSON array.`,
      },
      { role: "user", content: `Platform: ${platformName}, Audience: ${audience}` },
    ],
    max_tokens: 500,
    temperature: 0.6,
  });

  const text = res.choices[0]?.message?.content?.trim() || "[]";
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

/** AI chat assistant — conversational post creation */
export async function chatAssistant(
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Promise<string> {
  const client = getClient();
  if (!client) throw new Error("AI not configured. Add OPENAI_API_KEY to environment variables.");

  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are Scheduliz AI — a helpful social media assistant. You help users:
- Draft and refine social media posts
- Suggest hashtags, hooks, and CTAs
- Create platform-specific content variants
- Give social media strategy advice
- Generate content ideas

Be concise, friendly, and actionable. Use emojis sparingly. 
When generating posts, format them clearly so users can copy them.
If asked to create a post, provide it ready to use.`,
      },
      ...messages,
    ],
    max_tokens: 800,
    temperature: 0.7,
  });

  return res.choices[0]?.message?.content?.trim() || "Sorry, I couldn't generate a response.";
}
