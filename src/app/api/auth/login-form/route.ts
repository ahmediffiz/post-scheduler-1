import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createSession, setSessionCookieOnResponse, sanitizeRedirectPath } from "@/lib/auth";

/**
 * Server-side form login handler.
 * The browser submits a <form action="/api/auth/login-form" method="POST">.
 * This validates credentials, sets the cookie, and redirects — all server-side.
 * No JavaScript needed. Works in every browser and proxy environment.
 */
export async function POST(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  const baseUrl = `https://${host}`;

  try {
    const formData = await req.formData();
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const redirectTo = sanitizeRedirectPath(formData.get("redirect") as string);

    if (!email || !password) {
      return NextResponse.redirect(`${baseUrl}/login?error=Email+and+password+are+required`, { status: 303 });
    }

    const userRows = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);

    if (!userRows.length) {
      return NextResponse.redirect(`${baseUrl}/login?error=Invalid+email+or+password`, { status: 303 });
    }

    const user = userRows[0];
    const validPassword = await bcrypt.compare(password, user.passwordHash);

    if (!validPassword) {
      return NextResponse.redirect(`${baseUrl}/login?error=Invalid+email+or+password`, { status: 303 });
    }

    const token = await createSession(user.id);

    const response = NextResponse.redirect(`${baseUrl}${redirectTo}`, { status: 303 });
    setSessionCookieOnResponse(response, token);

    return response;
  } catch (error) {
    console.error("Login form error:", error);
    return NextResponse.redirect(`${baseUrl}/login?error=Something+went+wrong`, { status: 303 });
  }
}
