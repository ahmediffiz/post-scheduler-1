import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { getAppBaseUrl } from "@/lib/app-url";

/** Target of the emailed verification link. */
export async function GET(req: NextRequest) {
  const base = getAppBaseUrl(req);
  try {
    const userId = await consumeAuthToken(req.nextUrl.searchParams.get("token") || "", "verify_email");
    if (!userId) {
      return NextResponse.redirect(`${base}/login?error=${encodeURIComponent("That verification link is invalid or has expired. Log in and request a new one.")}`, { status: 303 });
    }
    await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
    return NextResponse.redirect(`${base}/dashboard?verified=1`, { status: 303 });
  } catch (err) {
    console.error("Verify email error:", err);
    return NextResponse.redirect(`${base}/login?error=Something+went+wrong`, { status: 303 });
  }
}
