import { db } from "@/db";
import { timeSlots } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const all = await db
    .select()
    .from(timeSlots)
    .where(eq(timeSlots.userId, auth.ownerId))
    .orderBy(desc(timeSlots.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  const { name, days, time, platforms, enabled } = await req.json();
  if (!name || !time) return NextResponse.json({ error: "Name and time required" }, { status: 400 });

  const [slot] = await db.insert(timeSlots).values({
    userId: auth.ownerId,
    name, days: days || [1, 2, 3, 4, 5], time, platforms: platforms || [], enabled: enabled ?? true,
  }).returning();
  return NextResponse.json(slot, { status: 201 });
}
