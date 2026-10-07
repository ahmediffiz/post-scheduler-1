import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSession, setSessionCookieOnResponse } from "@/lib/auth";
import { getAppBaseUrl } from "@/lib/app-url";
import { GRAPH_BASE_URL } from "@/lib/meta-graph";
import bcrypt from "bcryptjs";
import { markEmailVerified } from "@/lib/auth-tokens";
import crypto from "crypto";

const PROVIDERS: Record<string, {
  clientId: string; clientSecret: string;
  tokenUrl: string; userInfoUrl: string;
}> = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://www.googleapis.com/oauth2/v2/userinfo",
  },
  facebook: {
    clientId: process.env.FACEBOOK_CLIENT_ID || "",
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET || "",
    tokenUrl: `${GRAPH_BASE_URL}/oauth/access_token`,
    userInfoUrl: `${GRAPH_BASE_URL}/me?fields=id,name,email,first_name,last_name,picture`,
  },
  twitter: {
    clientId: process.env.TWITTER_CLIENT_ID || "",
    clientSecret: process.env.TWITTER_CLIENT_SECRET || "",
    tokenUrl: "https://api.x.com/2/oauth2/token",
    userInfoUrl: "https://api.x.com/2/users/me?user.fields=profile_image_url",
  },
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  const baseUrl = getAppBaseUrl(req);
  const redirectUri = `${baseUrl}/api/auth/social/${provider}/callback`;

  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(`${baseUrl}/login?error=${error || "no_code"}`);
  }

  const config = PROVIDERS[provider];
  if (!config) return NextResponse.redirect(`${baseUrl}/login?error=unknown_provider`);

  try {
    // Exchange code for token
    const tokenBody: Record<string, string> = {
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    };

    const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };

    if (provider === "twitter") {
      const verifier = req.cookies.get("oauth_verifier")?.value || "";
      tokenBody.client_id = config.clientId;
      tokenBody.code_verifier = verifier;
      headers.Authorization = `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`;
    } else {
      tokenBody.client_id = config.clientId;
      tokenBody.client_secret = config.clientSecret;
    }

    const tokenRes = await fetch(config.tokenUrl, {
      method: "POST",
      headers,
      body: new URLSearchParams(tokenBody),
    });

    if (!tokenRes.ok) {
      console.error(`${provider} token error:`, await tokenRes.text());
      return NextResponse.redirect(`${baseUrl}/login?error=${provider}_token_failed`);
    }

    const tokens = await tokenRes.json();
    const accessToken = tokens.access_token;

    // Fetch user profile
    const meRes = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const me = await meRes.json();

    // Extract profile
    let email = "";
    let firstName = "";
    let lastName = "";

    if (provider === "google") {
      email = me.email || "";
      firstName = me.given_name || me.name?.split(" ")[0] || "User";
      lastName = me.family_name || me.name?.split(" ").slice(1).join(" ") || "";
    } else if (provider === "facebook") {
      email = me.email || "";
      firstName = me.first_name || me.name?.split(" ")[0] || "User";
      lastName = me.last_name || me.name?.split(" ").slice(1).join(" ") || "";
    } else if (provider === "twitter") {
      const u = me.data;
      email = ""; // Twitter doesn't provide email in basic scope
      firstName = u?.name?.split(" ")[0] || u?.username || "User";
      lastName = u?.name?.split(" ").slice(1).join(" ") || "";
    }

    if (!email && provider === "twitter") {
      // Create email from username
      email = `${me.data?.username || crypto.randomBytes(4).toString("hex")}@x.placeholder`;
    }

    if (!email) {
      return NextResponse.redirect(`${baseUrl}/login?error=no_email`);
    }

    // Find or create user
    let [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);

    if (!user) {
      const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
      [user] = await db.insert(users).values({
        firstName: firstName || "User",
        lastName: lastName || "",
        email: email.toLowerCase(),
        passwordHash,
      }).returning();
      // The provider already verified this address.
      await markEmailVerified(user.id);
    }

    // Create session
    const token = await createSession(user.id);

    const response = NextResponse.redirect(`${baseUrl}/dashboard`);
    setSessionCookieOnResponse(response, token);
    // Clean up OAuth cookies
    response.cookies.delete("oauth_state");
    response.cookies.delete("oauth_verifier");

    return response;
  } catch (err) {
    console.error(`${provider} auth error:`, err);
    return NextResponse.redirect(`${baseUrl}/login?error=${provider}_auth_failed`);
  }
}
