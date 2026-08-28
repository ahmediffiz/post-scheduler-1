import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

const KEYS = ["postPublished", "postFailed", "weeklySummary"] as const;

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const [user] = await db.select({ notificationPrefs: users.notificationPrefs }).from(users).where(eq(users.id, auth.userId)).limit(1);
  return NextResponse.json(user?.notificationPrefs || { postPublished: true, postFailed: true, weeklySummary: false });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const [user] = await db.select({ notificationPrefs: users.notificationPrefs }).from(users).where(eq(users.id, auth.userId)).limit(1);
  const current = user?.notificationPrefs || { postPublished: true, postFailed: true, weeklySummary: false };

  const next = { ...current };
  for (const key of KEYS) {
    if (typeof body[key] === "boolean") next[key] = body[key];
  }

  await db.update(users).set({ notificationPrefs: next, updatedAt: new Date() }).where(eq(users.id, auth.userId));
  return NextResponse.json(next);
}
