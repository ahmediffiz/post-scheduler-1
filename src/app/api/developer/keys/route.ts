import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { generateApiKey } from "@/lib/api-auth";
import { requireApiUser } from "@/lib/auth";

/** List API keys (hides actual key, shows prefix only) — scoped to the current user */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const keys = await db.select({
    id: apiKeys.id, name: apiKeys.name, keyPrefix: apiKeys.keyPrefix,
    scopes: apiKeys.scopes, lastUsedAt: apiKeys.lastUsedAt,
    expiresAt: apiKeys.expiresAt, revoked: apiKeys.revoked, createdAt: apiKeys.createdAt,
  }).from(apiKeys)
    .where(eq(apiKeys.userId, auth.userId))
    .orderBy(desc(apiKeys.createdAt));

  return NextResponse.json(keys.map(k => ({
    ...k,
    lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
    expiresAt: k.expiresAt?.toISOString() ?? null,
    createdAt: k.createdAt.toISOString(),
  })));
}

/** Create a new API key — returns the raw key ONCE. Bound to the current user. */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { name, scopes } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const { rawKey, keyHash, keyPrefix } = generateApiKey();

  const [key] = await db.insert(apiKeys).values({
    userId: auth.userId,
    name,
    keyHash,
    keyPrefix,
    scopes: scopes || ["posts:read", "posts:write", "channels:read"],
  }).returning();

  return NextResponse.json({
    id: key.id,
    name: key.name,
    key: rawKey, // ⚠️ Only returned once on creation
    keyPrefix,
    scopes: key.scopes,
    message: "Save this key securely. It won't be shown again.",
  }, { status: 201 });
}
