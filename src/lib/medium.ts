import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";

/** Publishes a post to the connected Medium account. */
export async function postToMedium(channelId: number, text: string) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const authorId = channel?.platformUserId;
  if (!authorId) throw new Error("Medium channel is missing its author ID — reconnect it");

  const accessToken = await getValidAccessToken("medium", channelId);
  const title = text.split("\n")[0].slice(0, 100) || "Untitled";

  const res = await fetch(`https://api.medium.com/v1/users/${authorId}/posts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      title,
      contentFormat: "markdown",
      content: text,
      publishStatus: "public",
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Medium post failed:", err);
    throw new Error(`Medium post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  const data = await res.json();
  return { id: data?.data?.id as string | undefined, url: data?.data?.url as string | undefined };
}
