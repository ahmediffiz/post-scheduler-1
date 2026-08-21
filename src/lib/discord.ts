import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPublicMediaUrl } from "./media";

/**
 * Posts a message to the Discord channel via the webhook granted when the
 * channel was connected (see runPostConnectHook in social-auth.ts). Webhooks
 * don't expire, so no token refresh is needed here.
 */
export async function postToDiscord(channelId: number, text: string, mediaUrls?: string[]) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const webhookUrl = channel?.metadata?.webhookUrl;
  if (!webhookUrl) throw new Error("Discord channel is missing its webhook — reconnect it");

  const body: Record<string, unknown> = { content: text };
  if (mediaUrls && mediaUrls.length > 0) {
    body.embeds = mediaUrls.slice(0, 10).map((url) => ({ image: { url: getPublicMediaUrl(url) } }));
  }

  const res = await fetch(`${webhookUrl}?wait=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Discord post failed:", err);
    throw new Error(`Discord post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  return res.json() as Promise<{ id: string }>;
}
