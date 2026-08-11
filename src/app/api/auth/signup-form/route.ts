import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createSession, setSessionCookieOnResponse } from "@/lib/auth";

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

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.redirect(`${baseUrl}/signup?error=All+fields+are+required`);
    }

    if (password.length < 6) {
      return NextResponse.redirect(`${baseUrl}/signup?error=Password+must+be+at+least+6+characters`);
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.redirect(`${baseUrl}/signup?error=An+account+with+this+email+already+exists`);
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

    const token = await createSession(newUser[0].id);

    const response = NextResponse.redirect(`${baseUrl}/dashboard`, { status: 303 });
    setSessionCookieOnResponse(response, token);

    return response;
  } catch (error) {
    console.error("Signup form error:", error);
    return NextResponse.redirect(`${baseUrl}/signup?error=Something+went+wrong`);
  }
}
