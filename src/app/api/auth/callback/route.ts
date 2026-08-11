import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { setSessionCookieOnResponse } from "@/lib/auth";

/**
 * Auth callback — the browser navigates HERE (not fetch).
 * This sets the cookie via a redirect response, which is the most
 * reliable way to set cookies across all environments and proxies.
 */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const redirectPath = req.nextUrl.searchParams.get("redirect") || "/dashboard";

  // Build the correct public URL from request headers
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  // Always use https for the public-facing URL
  const baseUrl = `https://${host}`;

  if (!token) {
    return NextResponse.redirect(`${baseUrl}/login`);
  }

  // Validate the token exists in DB
  const sessionRows = await db
    .select()
    .from(sessions)
    .where(eq(sessions.token, token))
    .limit(1);

  if (!sessionRows.length) {
    return NextResponse.redirect(`${baseUrl}/login`);
  }

  // Create redirect response and set cookie on it
  const response = NextResponse.redirect(`${baseUrl}${redirectPath}`);
  setSessionCookieOnResponse(response, token);

  return response;
}
