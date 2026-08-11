import crypto from "crypto";
import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest } from "next/server";

/** Generate a new API key: returns the raw key (show once) and the hash */
export function generateApiKey(): { rawKey: string; keyHash: string; keyPrefix: string } {
  const rawKey = `sk_live_${crypto.randomBytes(32).toString("hex")}`;
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
  const keyPrefix = rawKey.slice(0, 12);
  return { rawKey, keyHash, keyPrefix };
}

/** Validate an API key from request header and return the userId */
export async function authenticateApiKey(req: NextRequest): Promise<{ userId: number; scopes: string[] } | null> {
  const authHeader = req.headers.get("authorization");
  return authenticateApiKeyFromHeader(authHeader);
}

/** Validate an API key from a raw Authorization header value */
export async function authenticateApiKeyFromHeader(
  authHeader: string | null
): Promise<{ userId: number; scopes: string[] } | null> {
  if (!authHeader?.startsWith("Bearer sk_live_")) return null;

  const rawKey = authHeader.replace("Bearer ", "");
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

  const [key] = await db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, keyHash), eq(apiKeys.revoked, false)))
    .limit(1);

  if (!key) return null;
  if (key.expiresAt && new Date() > key.expiresAt) return null;

  // Update last used
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, key.id));

  return { userId: key.userId, scopes: key.scopes };
}

/** Check if scopes include the required permission */
export function hasScope(scopes: string[], required: string): boolean {
  return scopes.includes(required) || scopes.includes("*");
}
