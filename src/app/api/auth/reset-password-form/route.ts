import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { consumeAuthToken, markEmailVerified } from "@/lib/auth-tokens";
import { getAppBaseUrl } from "@/lib/app-url";

/** <form action="/api/auth/reset-password-form" method="POST"> — sets the new password. */
export async function POST(req: NextRequest) {
  const base = getAppBaseUrl(req);
  const back = (token: string, msg: string) =>
    NextResponse.redirect(`${base}/reset-password?token=${encodeURIComponent(token)}&error=${encodeURIComponent(msg)}`, { status: 303 });

  try {
    const formData = await req.formData();
    const token = String(formData.get("token") || "");
    const password = String(formData.get("password") || "");
    const confirm = String(formData.get("confirm") || "");

    // Validate BEFORE consuming so a typo doesn't burn the single-use link.
    if (password.length < 6) return back(token, "Password must be at least 6 characters.");
    if (password !== confirm) return back(token, "Passwords don't match.");

    const userId = await consumeAuthToken(token, "reset_password");
    if (!userId) {
      return NextResponse.redirect(`${base}/forgot-password?error=${encodeURIComponent("That reset link is invalid or has expired. Request a new one.")}`, { status: 303 });
    }

    await db.update(users).set({ passwordHash: await bcrypt.hash(password, 12), updatedAt: new Date() }).where(eq(users.id, userId));
    // Sign out every existing session — whoever had the old password is out.
    await db.delete(sessions).where(eq(sessions.userId, userId));
    // They proved control of the inbox, so the address is verified too.
    await markEmailVerified(userId);

    return NextResponse.redirect(`${base}/login?reset=1`, { status: 303 });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.redirect(`${base}/forgot-password?error=Something+went+wrong`, { status: 303 });
  }
}
