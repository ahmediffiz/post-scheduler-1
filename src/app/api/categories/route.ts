import { db } from "@/db";
import { categories } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(categories)
    .where(eq(categories.userId, auth.ownerId))
    .orderBy(desc(categories.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const { name, color } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const [cat] = await db
    .insert(categories)
    .values({ userId: auth.ownerId, name, color: color || "#8b5cf6" })
    .returning();
  return NextResponse.json(cat, { status: 201 });
}
