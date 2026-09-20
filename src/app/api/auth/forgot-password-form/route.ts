import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hasRecentToken } from "@/lib/auth-tokens";
import { sendPasswordResetEmail } from "@/lib/auth-emails";
import { getAppBaseUrl } from "@/lib/app-url";

/**
 * <form action="/api/auth/forgot-password-form" method="POST">
 * Always answers the same way whether or not the email exists (no account enumeration).
 */
export async function POST(req: NextRequest) {
  const base = getAppBaseUrl(req);
  const done = () => NextResponse.redirect(`${base}/forgot-password?sent=1`, { status: 303 });

  try {
    const formData = await req.formData();
    const email = String(formData.get("email") || "").toLowerCase().trim();
    if (!email) {
      return NextResponse.redirect(`${base}/forgot-password?error=${encodeURIComponent("Please enter your email address.")}`, { status: 303 });
    }

    const [user] = await db
      .select({ id: users.id, email: users.email, firstName: users.firstName })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (user && !(await hasRecentToken(user.id, "reset_password", 60_000))) {
      await sendPasswordResetEmail(user, base);
    }
  } catch (err) {
    console.error("Forgot password error:", err);
  }
  return done();
}
