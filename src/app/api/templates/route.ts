import { db } from "@/db";
import { templates } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(templates)
    .where(eq(templates.userId, auth.ownerId))
    .orderBy(desc(templates.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const { name, content, platforms, categoryId } = await req.json();
  if (!name || !content) return NextResponse.json({ error: "Name and content required" }, { status: 400 });

  const [tmpl] = await db
    .insert(templates)
    .values({ userId: auth.ownerId, name, content, platforms: platforms || [], categoryId })
    .returning();
  return NextResponse.json(tmpl, { status: 201 });
}
