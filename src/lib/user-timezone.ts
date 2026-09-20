import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { DEFAULT_TIMEZONE, isValidTimeZone } from "./timezone";

/** The user's saved IANA timezone (UTC if unset/invalid). */
export async function getUserTimeZone(userId: number): Promise<string> {
  const [row] = await db.select({ tz: users.timezone }).from(users).where(eq(users.id, userId)).limit(1);
  return row && isValidTimeZone(row.tz) ? row.tz : DEFAULT_TIMEZONE;
}
