import { db } from "@/db";
import { teamInvites, teamMembers, users, activityLog } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { userId } = await req.json();

  const [invite] = await db.select().from(teamInvites).where(eq(teamInvites.token, token)).limit(1);
  if (!invite) return NextResponse.json({ error: "Invalid invite" }, { status: 404 });
  if (invite.status !== "pending") return NextResponse.json({ error: "Invite already used" }, { status: 400 });
  if (new Date() > invite.expiresAt) {
    await db.update(teamInvites).set({ status: "expired" }).where(eq(teamInvites.id, invite.id));
    return NextResponse.json({ error: "Invite expired" }, { status: 400 });
  }

  // Resolve user — either from body or by matching invite email
  let resolvedUserId = userId;
  if (!resolvedUserId) {
    const [u] = await db.select().from(users).where(eq(users.email, invite.email)).limit(1);
    if (u) resolvedUserId = u.id;
  }
  if (!resolvedUserId) return NextResponse.json({ error: "User not found. Sign up first." }, { status: 400 });

  // Add to team
  await db.insert(teamMembers).values({ workspaceId: invite.workspaceId, userId: resolvedUserId, role: invite.role });
  await db.update(teamInvites).set({ status: "accepted" }).where(eq(teamInvites.id, invite.id));
  await db.insert(activityLog).values({ workspaceId: invite.workspaceId, userId: resolvedUserId, action: "member_joined", entityType: "member", entityId: resolvedUserId, details: `Joined via invite as ${invite.role}` });

  return NextResponse.json({ success: true, workspaceId: invite.workspaceId });
}
