import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import crypto from "crypto";

export const SESSION_COOKIE = "scheduliz_session";
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days in seconds

const isProd = process.env.NODE_ENV === "production";

export function generateToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

export async function createSession(userId: number): Promise<string> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000);

  await db.insert(sessions).values({
    userId,
    token,
    expiresAt,
  });

  return token;
}

/**
 * Set the session cookie directly on a NextResponse object.
 * httpOnly + secure (in production) so the token cannot be read by
 * client-side JS (XSS-safe) and is never sent over plain HTTP.
 */
export function setSessionCookieOnResponse(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}

/**
 * Clear the session cookie on a NextResponse object.
 */
export function clearSessionCookieOnResponse(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

/**
 * Restricts a post-login/signup redirect target to a same-site relative
 * path, so a crafted `?redirect=` query param can't send the browser to an
 * external site (open redirect) right after authenticating.
 */
export function sanitizeRedirectPath(path: string | null | undefined, fallback = "/dashboard"): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return fallback;
  return path;
}

export async function getSessionToken(): Promise<string | undefined> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

export type AuthUser = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  company: string | null;
  avatarUrl: string | null;
  plan: string;
  role: string;
  timezone: string;
  createdAt: Date;
};

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getSessionToken();
  if (!token) return null;

  try {
    const sessionRows = await db
      .select()
      .from(sessions)
      .where(eq(sessions.token, token))
      .limit(1);

    if (!sessionRows.length) return null;

    const session = sessionRows[0];
    if (new Date() > session.expiresAt) {
      await db.delete(sessions).where(eq(sessions.id, session.id));
      return null;
    }

    const userRows = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        company: users.company,
        avatarUrl: users.avatarUrl,
        plan: users.plan,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!userRows[0]) return null;

    // Read separately: a timezone problem must never invalidate the session.
    let timezone = "UTC";
    try {
      const [tz] = await db.select({ timezone: users.timezone }).from(users).where(eq(users.id, session.userId)).limit(1);
      if (tz?.timezone) timezone = tz.timezone;
    } catch (err) {
      console.error("timezone lookup failed:", err);
    }
    return { ...userRows[0], timezone };
  } catch {
    return null;
  }
}

export async function deleteSession(token: string) {
  await db.delete(sessions).where(eq(sessions.token, token));
}

/**
 * For use in Server Components / pages. Returns the current user or, if
 * unauthenticated, redirects to /login.
 */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    const { redirect } = await import("next/navigation");
    redirect("/login");
  }
  return user as AuthUser;
}

/**
 * Resolve the authenticated user id from either a session cookie
 * (first-party dashboard calls) or a Bearer API key (public v1 API).
 * Returns null when neither is valid.
 */
export async function getAuthedUserId(
  req?: { headers: { get(name: string): string | null } }
): Promise<number | null> {
  const user = await getCurrentUser();
  if (user) return user.id;

  if (req) {
    const { authenticateApiKeyFromHeader } = await import("@/lib/api-auth");
    const authHeader = req.headers.get("authorization");
    if (authHeader) {
      const result = await authenticateApiKeyFromHeader(authHeader);
      if (result) return result.userId;
    }
  }

  return null;
}

/**
 * Convenience guard for API routes. Returns { userId } on success or a
 * ready-to-return 401 NextResponse on failure.
 *
 *   const auth = await requireApiUser(req);
 *   if (auth instanceof NextResponse) return auth;
 *   const { userId } = auth;
 */
export async function requireApiUser(req?: {
  headers: { get(name: string): string | null };
}): Promise<{ userId: number } | NextResponse> {
  const userId = await getAuthedUserId(req);
  if (userId == null) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return { userId };
}
