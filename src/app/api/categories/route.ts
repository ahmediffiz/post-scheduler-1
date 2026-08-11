import { db } from "@/db";
import { categories } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const all = await db.select().from(categories).orderBy(desc(categories.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const { name, color } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
  const [cat] = await db.insert(categories).values({ name, color: color || "#8b5cf6" }).returning();
  return NextResponse.json(cat, { status: 201 });
}
