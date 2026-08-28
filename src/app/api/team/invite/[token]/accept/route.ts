import { db } from "@/db";
import { teamInvites, teamMembers, activityLog } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, getCurrentUser } from "@/lib/auth";
import { canJoinNewTeam } from "@/lib/team";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { token } = await params;
  const [invite] = await db.select().from(teamInvites).where(eq(teamInvites.token, token)).limit(1);
  if (!invite) return NextResponse.json({ error: "Invalid invite" }, { status: 404 });
  if (invite.status !== "pending") return NextResponse.json({ error: "This invite has already been used" }, { status: 400 });
  if (new Date() > invite.expiresAt) {
    await db.update(teamInvites).set({ status: "expired" }).where(eq(teamInvites.id, invite.id));
    return NextResponse.json({ error: "This invite has expired" }, { status: 400 });
  }

  // The accepting identity is always the logged-in session — never trust a
  // client-supplied user id here, or anyone with the token could add an
  // arbitrary account to the team.
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (me.email.toLowerCase() !== invite.email.toLowerCase()) {
    return NextResponse.json(
      { error: `This invite was sent to ${invite.email}. Log in with that email to accept it.` },
      { status: 403 }
    );
  }

  const [alreadyMember] = await db.select().from(teamMembers)
    .where(and(eq(teamMembers.workspaceId, invite.workspaceId), eq(teamMembers.userId, me.id))).limit(1);
  if (alreadyMember) {
    await db.update(teamInvites).set({ status: "accepted" }).where(eq(teamInvites.id, invite.id));
    return NextResponse.json({ success: true, workspaceId: invite.workspaceId });
  }

  // Each account belongs to one team at a time — someone who already has a
  // real team (with content or other members) can't silently start sharing
  // a different account's data by accepting a second invite. An untouched
  // auto-provisioned solo team is released automatically.
  const canJoin = await canJoinNewTeam(me.id);
  if (!canJoin.ok) {
    return NextResponse.json({ error: canJoin.reason }, { status: 409 });
  }

  await db.insert(teamMembers).values({ workspaceId: invite.workspaceId, userId: me.id, role: invite.role });
  await db.update(teamInvites).set({ status: "accepted" }).where(eq(teamInvites.id, invite.id));
  await db.insert(activityLog).values({
    workspaceId: invite.workspaceId, userId: me.id, action: "member_joined",
    entityType: "member", entityId: me.id, details: `Joined as ${invite.role}`,
  });

  return NextResponse.json({ success: true, workspaceId: invite.workspaceId });
}
