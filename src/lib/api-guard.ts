import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";

/**
 * Resolves the caller and the account that owns their data in one step.
 *
 * Nearly every resource route needs the same two things: a 401 for anonymous
 * callers, and the *owner* id rather than the caller's own id, since a
 * teammate works inside the account owner's data. Routes that did this by
 * hand were easy to write without the ownership half — a row id alone was
 * enough to read or delete another account's record.
 *
 *   const auth = await requireOwner(req);
 *   if (auth instanceof NextResponse) return auth;
 *   const { ownerId } = auth;
 *   // ...and always scope the query: and(eq(t.id, id), eq(t.userId, ownerId))
 */
export async function requireOwner(req?: {
  headers: { get(name: string): string | null };
}): Promise<{ userId: number; ownerId: number } | NextResponse> {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  return { userId: auth.userId, ownerId: await getAccountOwnerId(auth.userId) };
}

/**
 * Parses a path id, rejecting anything non-numeric.
 *
 * `parseInt(id)` on a junk segment yields NaN, which Drizzle happily sends to
 * Postgres as a comparison that silently matches nothing — a 404 where a 400
 * is the honest answer.
 */
export function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const BAD_ID = NextResponse.json({ error: "Invalid id" }, { status: 400 });
export const NOT_FOUND = NextResponse.json({ error: "Not found" }, { status: 404 });
