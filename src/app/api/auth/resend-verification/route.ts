import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth";
import { hasRecentToken } from "@/lib/auth-tokens";
import { sendVerificationEmail } from "@/lib/auth-emails";
import { getAppBaseUrl } from "@/lib/app-url";

/** Logged-in users can request a fresh verification email (throttled to 1/min). */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const [user] = await db
      .select({ id: users.id, email: users.email, firstName: users.firstName, verifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1);
    if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (user.verifiedAt) return NextResponse.json({ ok: true, alreadyVerified: true });

    if (await hasRecentToken(user.id, "verify_email", 60_000)) {
      return NextResponse.json({ error: "A verification email was just sent. Please wait a minute before requesting another." }, { status: 429 });
    }
    const sent = await sendVerificationEmail(user, getAppBaseUrl(req));
    if (!sent) return NextResponse.json({ error: "We couldn't send the email right now. Please try again later." }, { status: 502 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Resend verification error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
