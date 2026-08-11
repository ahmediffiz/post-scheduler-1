import { db } from "@/db";
import { rssFeeds } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const all = await db.select().from(rssFeeds).orderBy(desc(rssFeeds.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const { name, url, platforms, autoPublish, template, categoryId } = await req.json();
  if (!name || !url) return NextResponse.json({ error: "Name and URL required" }, { status: 400 });
  const [feed] = await db.insert(rssFeeds).values({
    name, url, platforms: platforms || [], autoPublish: autoPublish ?? false,
    template: template || "{{title}}\n\n{{link}}", categoryId,
  }).returning();
  return NextResponse.json(feed, { status: 201 });
}
