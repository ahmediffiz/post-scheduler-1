import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { saveUserTimeZone } from "@/lib/user-timezone";
import { sendVerificationEmail } from "@/lib/auth-emails";
import { getAppBaseUrl } from "@/lib/app-url";
import { createSession, setSessionCookieOnResponse } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { firstName, lastName, email, password } = body;

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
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
      .returning({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        plan: users.plan,
      });

    // Best-effort: a timezone problem must never block account creation.
    await saveUserTimeZone(newUser[0].id, body.timezone);

    // Best-effort too: the account is created even if the email can't be sent
    // (the dashboard banner lets the user request another).
    await sendVerificationEmail(
      { id: newUser[0].id, email: email.toLowerCase().trim(), firstName: firstName.trim() },
      getAppBaseUrl(req)
    );

    const token = await createSession(newUser[0].id);

    const response = NextResponse.json(
      { user: newUser[0], token },
      { status: 201 }
    );
    setSessionCookieOnResponse(response, token);

    return response;
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
