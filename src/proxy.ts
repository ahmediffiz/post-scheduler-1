import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "scheduliz_session";

/**
 * Public API path prefixes that must NOT require a session cookie.
 * Everything else under /api is treated as first-party and requires a
 * session (the route handler still does the real DB-backed validation;
 * this middleware is only a fast, coarse gate at the edge).
 */
const PUBLIC_API_PREFIXES = [
  "/api/auth", // login, signup, logout, callback, me
  "/api/webhooks", // signed third-party webhooks (verify their own signatures)
  "/api/cron", // protected by CRON_SECRET inside the handler
  "/api/contact", // public contact form (logged-out visitors); handler validates + rate-limits
  "/api/health", // health check
  "/api/team/invite", // invite landing page needs to read invite info pre-login; handlers do their own auth
  "/api/v1", // public developer API — authenticates via Bearer API key
  "/api/integrations", // OAuth authorize/callback redirects
];

function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get(SESSION_COOKIE)?.value);

  // Protect dashboard pages: redirect to /login when no session cookie.
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!hasSession) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Protect first-party API routes: 401 when no session cookie.
  // Public API routes (auth, webhooks, cron, health, v1, integrations)
  // and Bearer-key callers are allowed through to their handlers, which
  // perform their own authentication.
  if (pathname.startsWith("/api/")) {
    if (isPublicApi(pathname)) {
      return NextResponse.next();
    }
    const hasBearer = req.headers
      .get("authorization")
      ?.startsWith("Bearer sk_live_");
    if (!hasSession && !hasBearer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
