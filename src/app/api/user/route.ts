import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireApiUser, clearSessionCookieOnResponse } from "@/lib/auth";

/**
 * Delete the caller's own account. Cascades (declared on the schema's
 * foreign keys) remove their sessions, and — if they own a team — the
 * team's workspace, memberships, posts, and channels along with it, since
 * those are all keyed off the owning user's id.
 */
export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { password } = await req.json().catch(() => ({ password: undefined }));
  if (!password) {
    return NextResponse.json({ error: "Password is required to delete your account" }, { status: 400 });
  }

  const [user] = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  // Cascades on the schema's foreign keys clean up sessions (and, if this
  // user owns a team, the team's workspace/memberships/posts/channels too).
  await db.delete(users).where(eq(users.id, auth.userId));

  const response = NextResponse.json({ success: true });
  return clearSessionCookieOnResponse(response);
}
