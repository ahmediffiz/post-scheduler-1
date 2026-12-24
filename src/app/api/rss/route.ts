import { db } from "@/db";
import { rssFeeds } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(rssFeeds)
    .where(eq(rssFeeds.userId, auth.ownerId))
    .orderBy(desc(rssFeeds.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const { name, url, platforms, autoPublish, template, categoryId } = await req.json();
  if (!name || !url) return NextResponse.json({ error: "Name and URL required" }, { status: 400 });

  const [feed] = await db.insert(rssFeeds).values({
    userId: auth.ownerId,
    name, url, platforms: platforms || [], autoPublish: autoPublish ?? false,
    template: template || "{{title}}\n\n{{link}}", categoryId,
  }).returning();
  return NextResponse.json(feed, { status: 201 });
}
