import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getValidAccessToken } from "./social-auth";

/** Submits a self (text) post to the connected user's own profile — u/&lt;username&gt;. */
export async function postToReddit(channelId: number, text: string) {
  const [channel] = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const username = channel?.name;
  if (!username) throw new Error("Reddit channel is missing its username — reconnect it");

  const accessToken = await getValidAccessToken("reddit", channelId);
  const title = text.split("\n")[0].slice(0, 300) || "Untitled";

  const res = await fetch("https://oauth.reddit.com/api/submit", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "Scheduliz/1.0",
    },
    body: new URLSearchParams({
      sr: `u_${username}`,
      kind: "self",
      title,
      text,
      api_type: "json",
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Reddit submit failed:", err);
    throw new Error(`Reddit post failed (${res.status}): ${err.slice(0, 300)}`);
  }

  const data = await res.json();
  const errors = data?.json?.errors;
  if (errors && errors.length > 0) {
    throw new Error(`Reddit post failed: ${JSON.stringify(errors[0])}`);
  }

  return { id: data?.json?.data?.name as string | undefined };
}
