import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { DEFAULT_TIMEZONE, isValidTimeZone } from "./timezone";

/** The user's saved IANA timezone (UTC if unset, invalid, or unreadable). Never throws. */
export async function getUserTimeZone(userId: number): Promise<string> {
  try {
    const [row] = await db.select({ tz: users.timezone }).from(users).where(eq(users.id, userId)).limit(1);
    return row && isValidTimeZone(row.tz) ? row.tz : DEFAULT_TIMEZONE;
  } catch (err) {
    console.error("getUserTimeZone failed:", err);
    return DEFAULT_TIMEZONE;
  }
}

/** Best-effort save of a browser-detected timezone (signup). Never throws. */
export async function saveUserTimeZone(userId: number, tz: unknown): Promise<void> {
  if (!isValidTimeZone(tz)) return;
  try {
    await db.update(users).set({ timezone: tz }).where(eq(users.id, userId));
  } catch (err) {
    console.error("saveUserTimeZone failed:", err);
  }
}
