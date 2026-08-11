import { db } from "@/db";
import { workspaces, teamMembers } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function GET() {
  const all = await db.select().from(workspaces).orderBy(desc(workspaces.createdAt));
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const { name, ownerId } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + crypto.randomBytes(3).toString("hex");
  const [ws] = await db.insert(workspaces).values({ name, slug, ownerId: ownerId || null }).returning();
  // Auto-add owner as admin member
  if (ownerId) {
    await db.insert(teamMembers).values({ workspaceId: ws.id, userId: ownerId, role: "admin" });
  }
  return NextResponse.json(ws, { status: 201 });
}
