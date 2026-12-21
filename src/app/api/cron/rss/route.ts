import { db } from "@/db";
import { rssFeeds, posts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/** Simple RSS XML parser — extracts items from RSS/Atom feeds */
function parseRSSItems(xml: string): Array<{ title: string; link: string; description: string }> {
  const items: Array<{ title: string; link: string; description: string }> = [];
  // Match <item> or <entry> blocks
  const itemRegex = /<(?:item|entry)[\s>]([\s\S]*?)<\/(?:item|entry)>/gi;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const title = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1").trim() || "";
    const link = block.match(/<link[^>]*href="([^"]*)"[^>]*\/?>/i)?.[1] || block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1]?.trim() || "";
    const description = block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1]?.replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").trim() || "";
    if (title) items.push({ title, link, description });
  }
  return items.slice(0, 5); // Process latest 5
}

export async function GET(req: NextRequest) {
  // Fetches every enabled feed and can create posts, so it is not something
  // an anonymous caller should be able to trigger. Fails closed: without a
  // configured secret the endpoint stays shut.
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  const key = req.nextUrl.searchParams.get("key");
  if (req.headers.get("authorization") !== `Bearer ${cronSecret}` && key !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const feeds = await db.select().from(rssFeeds).where(eq(rssFeeds.enabled, true));
  const results: Array<{ feedId: number; newPosts: number; error?: string }> = [];

  for (const feed of feeds) {
    try {
      const res = await fetch(feed.url, { next: { revalidate: 0 } });
      const xml = await res.text();
      const items = parseRSSItems(xml);
      let newPosts = 0;

      for (const item of items) {
        // Apply template
        let content = feed.template
          .replace(/\{\{title\}\}/g, item.title)
          .replace(/\{\{link\}\}/g, item.link)
          .replace(/\{\{description\}\}/g, item.description);

        await db.insert(posts).values({
          userId: feed.userId,
          content,
          status: feed.autoPublish ? "scheduled" : "draft",
          scheduledAt: feed.autoPublish ? new Date(Date.now() + 60000) : null,
          platforms: feed.platforms,
          mediaUrls: [],
          categoryId: feed.categoryId,
        });
        newPosts++;
      }

      await db.update(rssFeeds).set({ lastFetchedAt: new Date() }).where(eq(rssFeeds.id, feed.id));
      results.push({ feedId: feed.id, newPosts });
    } catch (err) {
      results.push({ feedId: feed.id, newPosts: 0, error: err instanceof Error ? err.message : "Failed" });
    }
  }

  return NextResponse.json({ processed: feeds.length, results });
}
