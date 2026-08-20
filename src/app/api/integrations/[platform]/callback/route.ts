import { NextRequest, NextResponse } from "next/server";
import { exchangeOAuthCode } from "@/lib/social-auth";
import { getAppBaseUrl } from "@/lib/app-url";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { platform } = await params;
  const baseUrl = getAppBaseUrl(req);
  const redirectUri = `${baseUrl}/api/integrations/${platform}/callback`;

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      `${baseUrl}/dashboard/channels?error=${encodeURIComponent(error)}`
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      `${baseUrl}/dashboard/channels?error=${platform}_missing_code`
    );
  }

  try {
    await exchangeOAuthCode(platform, code, state, redirectUri);
    return NextResponse.redirect(
      `${baseUrl}/dashboard/channels?success=${platform}_connected`
    );
  } catch (err) {
    console.error(`${platform} callback error:`, err);
    return NextResponse.redirect(
      `${baseUrl}/dashboard/channels?error=${platform}_callback_failed`
    );
  }
}
