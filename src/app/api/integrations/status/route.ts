import { NextResponse } from "next/server";
import { isPlatformConfigured } from "@/lib/social-auth";
import { PLATFORM_LIMITS } from "@/lib/platforms";

/** Which platforms have their env vars (OAuth app / bot token) set up server-side. */
export async function GET() {
  const status: Record<string, boolean> = {};
  for (const platform of Object.keys(PLATFORM_LIMITS)) {
    status[platform] = isPlatformConfigured(platform);
  }
  return NextResponse.json(status);
}
