import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";

/** Publishes a text-only share as the connected LinkedIn member. */
export async function postToLinkedIn(channelId: number, text: string) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const personId = channel?.platformUserId;
  if (!personId) throw new Error("LinkedIn channel is missing its member ID — reconnect it");

  const accessToken = await getValidAccessToken("linkedin", channelId);

  const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: `urn:li:person:${personId}`,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text },
          shareMediaCategory: "NONE",
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("LinkedIn post failed:", err);
    throw new Error(`LinkedIn post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  return { id: res.headers.get("x-restli-id") || undefined };
}
