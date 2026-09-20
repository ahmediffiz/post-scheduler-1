import { db } from "@/db";
import { teamInvites, teamMembers, users, notifications } from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";
import { assertWithinLimit, PlanLimitError } from "@/lib/plans";
import { getAppBaseUrl } from "@/lib/app-url";
import { sendTeamInviteEmail } from "@/lib/auth-emails";

/** Admin-only: send a team invite and return a shareable link. */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { email, role } = await req.json();
  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "email is required" }, { status: 400 });
  }
  const normalizedRole = role === "admin" ? "admin" : "member";
  const normalizedEmail = email.toLowerCase().trim();

  const ctx = await getTeamContext(auth.userId);
  if (ctx.role !== "admin") {
    return NextResponse.json({ error: "Only team admins can invite members" }, { status: 403 });
  }

  const [owner] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, ctx.ownerId)).limit(1);
  try {
    const [activeCount, pendingCount] = await Promise.all([
      db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.workspaceId, ctx.workspaceId)),
      db.select({ id: teamInvites.id }).from(teamInvites).where(and(eq(teamInvites.workspaceId, ctx.workspaceId), eq(teamInvites.status, "pending"))),
    ]);
    assertWithinLimit(owner?.plan || "starter", "teamMembers", activeCount.length + pendingCount.length, "team members");
  } catch (err) {
    if (err instanceof PlanLimitError) return NextResponse.json({ error: err.message }, { status: 402 });
    throw err;
  }

  // Already a member?
  const [existingUser] = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (existingUser) {
    const [existingMembership] = await db.select().from(teamMembers)
      .where(and(eq(teamMembers.workspaceId, ctx.workspaceId), eq(teamMembers.userId, existingUser.id))).limit(1);
    if (existingMembership) {
      return NextResponse.json({ error: "This person is already on your team" }, { status: 409 });
    }
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const [invite] = await db.insert(teamInvites).values({
    workspaceId: ctx.workspaceId, email: normalizedEmail, role: normalizedRole,
    invitedBy: auth.userId, token, expiresAt,
  }).returning();

  if (existingUser) {
    await db.insert(notifications).values({
      userId: existingUser.id, type: "invite",
      title: "Team invite received",
      message: `You've been invited to join a team as ${normalizedRole}.`,
      linkUrl: `/invite/${token}`,
    });
  }

  const baseUrl = getAppBaseUrl(req);
  const inviteLink = `${baseUrl}/invite/${token}`;

  // Email the invite. A send failure never fails the request — the link is still returned to share manually.
  const [inviter] = await db.select({ firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, auth.userId)).limit(1);
  const emailSent = await sendTeamInviteEmail({
    to: normalizedEmail,
    inviter: inviter ? `${inviter.firstName} ${inviter.lastName}`.trim() : "A teammate",
    role: normalizedRole,
    inviteUrl: inviteLink,
    baseUrl,
  });

  return NextResponse.json({ ...invite, createdAt: invite.createdAt.toISOString(), expiresAt: invite.expiresAt.toISOString(), inviteLink, emailSent }, { status: 201 });
}

/** List invites for the caller's own team. */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { workspaceId } = await getTeamContext(auth.userId);
  const invites = await db.select().from(teamInvites)
    .where(and(eq(teamInvites.workspaceId, workspaceId), inArray(teamInvites.status, ["pending", "accepted", "expired"])));

  return NextResponse.json(invites.map((i) => ({ ...i, createdAt: i.createdAt.toISOString(), expiresAt: i.expiresAt.toISOString() })));
}
