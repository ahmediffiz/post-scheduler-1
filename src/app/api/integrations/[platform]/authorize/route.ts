import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOAuthAuthorizeUrl, isPlatformConfigured } from "@/lib/social-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { platform } = await params;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  const baseUrl = `https://${host}`;

  if (!isPlatformConfigured(platform)) {
    return NextResponse.redirect(
      `${baseUrl}/dashboard/channels?error=${platform}_not_configured`
    );
  }

  const user = await getCurrentUser();
  const userId = user?.id || 0;

  const redirectUri = `${baseUrl}/api/integrations/${platform}/callback`;

  try {
    const authUrl = await getOAuthAuthorizeUrl(platform, userId, redirectUri);
    return NextResponse.redirect(authUrl);
  } catch (error) {
    console.error(`${platform} auth error:`, error);
    return NextResponse.redirect(
      `${baseUrl}/dashboard/channels?error=${platform}_auth_failed`
    );
  }
}
