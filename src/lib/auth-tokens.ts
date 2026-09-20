import crypto from "crypto";
import { db } from "@/db";
import { authTokens, users } from "@/db/schema";
import { and, eq, gt, isNull } from "drizzle-orm";

export type AuthTokenType = "verify_email" | "reset_password";

const hash = (raw: string) => crypto.createHash("sha256").update(raw).digest("hex");

/** Creates a token, storing only its SHA-256 hash. Returns the raw token to email. */
export async function createAuthToken(userId: number, type: AuthTokenType, ttlMs: number): Promise<string> {
  // Invalidate earlier unused tokens of this type so only the newest link works.
  await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.userId, userId), eq(authTokens.type, type), isNull(authTokens.usedAt)));

  const raw = crypto.randomBytes(32).toString("hex");
  await db.insert(authTokens).values({
    userId,
    type,
    tokenHash: hash(raw),
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return raw;
}

/** Atomically consumes a valid, unused, unexpired token. Returns the user id or null. */
export async function consumeAuthToken(raw: string, type: AuthTokenType): Promise<number | null> {
  if (!/^[a-f0-9]{64}$/.test(raw)) return null;
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(authTokens.tokenHash, hash(raw)),
        eq(authTokens.type, type),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, new Date())
      )
    )
    .returning({ userId: authTokens.userId });
  return row?.userId ?? null;
}

/** True if a token of this type was issued for the user in the last `windowMs` (throttle). */
export async function hasRecentToken(userId: number, type: AuthTokenType, windowMs: number): Promise<boolean> {
  const rows = await db
    .select({ createdAt: authTokens.createdAt })
    .from(authTokens)
    .where(and(eq(authTokens.userId, userId), eq(authTokens.type, type), gt(authTokens.createdAt, new Date(Date.now() - windowMs))))
    .limit(1);
  return rows.length > 0;
}

/** Best-effort: stamp the user's email as verified. Never throws. */
export async function markEmailVerified(userId: number): Promise<void> {
  try {
    await db.update(users).set({ emailVerifiedAt: new Date() }).where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
  } catch (err) {
    console.error("markEmailVerified failed:", err);
  }
}
