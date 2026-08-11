import { db } from "@/db";
import { teamInvites, teamMembers, users, notifications } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

/** Send an invite */
export async function POST(req: NextRequest) {
  const { workspaceId, email, role, invitedBy } = await req.json();
  if (!workspaceId || !email) return NextResponse.json({ error: "workspaceId and email required" }, { status: 400 });

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const [invite] = await db.insert(teamInvites).values({
    workspaceId, email: email.toLowerCase().trim(), role: role || "member",
    invitedBy: invitedBy || null, token, expiresAt,
  }).returning();

  // Create notification for the invited user if they already have an account
  const [existingUser] = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
  if (existingUser) {
    await db.insert(notifications).values({
      userId: existingUser.id, type: "invite",
      title: "Team invite received",
      message: `You've been invited to join a workspace as ${role || "member"}.`,
      linkUrl: `/api/team/invite/${token}/accept`,
    });
  }

  return NextResponse.json(invite, { status: 201 });
}

/** List pending invites */
export async function GET(req: NextRequest) {
  const wsId = req.nextUrl.searchParams.get("workspaceId");
  const filter = wsId ? eq(teamInvites.workspaceId, parseInt(wsId)) : undefined;
  const invites = await db.select().from(teamInvites).where(filter);
  return NextResponse.json(invites);
}
