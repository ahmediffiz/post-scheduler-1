import { NextResponse } from "next/server";
import { getSessionToken, deleteSession, clearSessionCookieOnResponse } from "@/lib/auth";

export async function POST() {
  try {
    const token = await getSessionToken();
    if (token) {
      await deleteSession(token);
    }
    const response = NextResponse.json({ success: true });
    clearSessionCookieOnResponse(response);
    return response;
  } catch (error) {
    console.error("Logout error:", error);
    const response = NextResponse.json({ success: true });
    clearSessionCookieOnResponse(response);
    return response;
  }
}
