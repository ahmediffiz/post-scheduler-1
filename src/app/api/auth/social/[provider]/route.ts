import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getAppBaseUrl } from "@/lib/app-url";
import { GRAPH_API_VERSION } from "@/lib/meta-graph";

const PROVIDERS: Record<string, {
  clientId: string; authUrl: string; scopes: string;
}> = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    scopes: "openid email profile",
  },
  facebook: {
    clientId: process.env.FACEBOOK_CLIENT_ID || "",
    authUrl: `https://www.facebook.com/${GRAPH_API_VERSION}/dialog/oauth`,
    scopes: "email,public_profile",
  },
  twitter: {
    clientId: process.env.TWITTER_CLIENT_ID || "",
    authUrl: "https://twitter.com/i/oauth2/authorize",
    scopes: "tweet.read users.read offline.access",
  },
};

/**
 * GET /api/auth/social/[provider]
 * Redirects user to the OAuth provider's authorization page
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  const baseUrl = getAppBaseUrl(req);

  const config = PROVIDERS[provider];
  if (!config || !config.clientId) {
    return NextResponse.redirect(`${baseUrl}/login?error=${provider}_not_configured`);
  }

  const state = crypto.randomBytes(16).toString("hex");
  const redirectUri = `${baseUrl}/api/auth/social/${provider}/callback`;

  const url = new URL(config.authUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", config.scopes);
  url.searchParams.set("state", state);

  if (provider === "google") {
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
  }

  if (provider === "twitter") {
    // Twitter uses PKCE
    const verifier = crypto.randomBytes(32).toString("base64url");
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "S256");
    // Store verifier in a cookie for the callback
    const response = NextResponse.redirect(url.toString());
    response.cookies.set("oauth_verifier", verifier, { httpOnly: true, path: "/", maxAge: 600 });
    response.cookies.set("oauth_state", state, { httpOnly: true, path: "/", maxAge: 600 });
    return response;
  }

  const response = NextResponse.redirect(url.toString());
  response.cookies.set("oauth_state", state, { httpOnly: true, path: "/", maxAge: 600 });
  return response;
}
