import { db } from "@/db";
import { teamInvites, workspaces } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/**
 * Public — returns just enough info to render the invite landing page
 * before the visitor is necessarily logged in. The token itself (32 random
 * bytes) is the secret; this doesn't require a session.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite] = await db.select().from(teamInvites).where(eq(teamInvites.token, token)).limit(1);
  if (!invite) return NextResponse.json({ error: "Invite not found" }, { status: 404 });

  const [workspace] = await db.select({ name: workspaces.name }).from(workspaces).where(eq(workspaces.id, invite.workspaceId)).limit(1);

  const status = invite.status === "pending" && new Date() > invite.expiresAt ? "expired" : invite.status;

  return NextResponse.json({
    teamName: workspace?.name || "a team",
    email: invite.email,
    role: invite.role,
    status,
  });
}
