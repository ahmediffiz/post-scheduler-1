import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { saveUserTimeZone } from "@/lib/user-timezone";
import { sendVerificationEmail } from "@/lib/auth-emails";
import { getAppBaseUrl } from "@/lib/app-url";
import { createSession, setSessionCookieOnResponse, sanitizeRedirectPath } from "@/lib/auth";

/**
 * Server-side form signup handler.
 * <form action="/api/auth/signup-form" method="POST">
 */
export async function POST(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  const baseUrl = `https://${host}`;

  try {
    const formData = await req.formData();
    const firstName = formData.get("firstName") as string;
    const lastName = formData.get("lastName") as string;
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const redirectTo = sanitizeRedirectPath(formData.get("redirect") as string);

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.redirect(`${baseUrl}/signup?error=All+fields+are+required`, { status: 303 });
    }

    if (password.length < 6) {
      return NextResponse.redirect(`${baseUrl}/signup?error=Password+must+be+at+least+6+characters`, { status: 303 });
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.redirect(`${baseUrl}/signup?error=An+account+with+this+email+already+exists`, { status: 303 });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await db
      .insert(users)
      .values({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.toLowerCase().trim(),
        passwordHash,
      })
      .returning({ id: users.id });

    // Best-effort: a timezone problem must never block account creation.
    await saveUserTimeZone(newUser[0].id, formData.get("timezone"));

    // Best-effort too: the account is created even if the email can't be sent
    // (the dashboard banner lets the user request another).
    await sendVerificationEmail(
      { id: newUser[0].id, email: email.toLowerCase().trim(), firstName: firstName.trim() },
      getAppBaseUrl(req)
    );

    const token = await createSession(newUser[0].id);

    const response = NextResponse.redirect(`${baseUrl}${redirectTo}`, { status: 303 });
    setSessionCookieOnResponse(response, token);

    return response;
  } catch (error) {
    console.error("Signup form error:", error);
    return NextResponse.redirect(`${baseUrl}/signup?error=Something+went+wrong`, { status: 303 });
  }
}
