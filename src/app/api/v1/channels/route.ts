import { db } from "@/db";
import { channels } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey, hasScope } from "@/lib/api-auth";
import { getAccountOwnerId } from "@/lib/team";

export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (!hasScope(auth.scopes, "channels:read")) return NextResponse.json({ error: "Missing scope: channels:read" }, { status: 403 });
  const ownerId = await getAccountOwnerId(auth.userId);

  const results = await db.select({
    id: channels.id, platform: channels.platform, name: channels.name,
    handle: channels.handle, connected: channels.connected, followers: channels.followers,
    createdAt: channels.createdAt,
  }).from(channels).where(eq(channels.userId, ownerId)).orderBy(desc(channels.createdAt));

  return NextResponse.json({
    data: results.map(c => ({ ...c, createdAt: c.createdAt.toISOString() })),
  });
}
