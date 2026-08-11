import { db } from "@/db";
import { templates } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const all = await db.select().from(templates).orderBy(desc(templates.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const { name, content, platforms, categoryId } = await req.json();
  if (!name || !content) return NextResponse.json({ error: "Name and content required" }, { status: 400 });
  const [tmpl] = await db.insert(templates).values({ name, content, platforms: platforms || [], categoryId }).returning();
  return NextResponse.json(tmpl, { status: 201 });
}
