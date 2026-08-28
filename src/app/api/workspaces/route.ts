import { db } from "@/db";
import { workspaces, teamMembers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

/**
 * Legacy multi-workspace listing, kept for API compatibility. The dashboard
 * now models one team per account (see /api/team) — this returns only
 * workspaces the caller actually belongs to, not every workspace in the app.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const rows = await db
    .select({ id: workspaces.id, name: workspaces.name, slug: workspaces.slug, ownerId: workspaces.ownerId, createdAt: workspaces.createdAt })
    .from(teamMembers)
    .innerJoin(workspaces, eq(teamMembers.workspaceId, workspaces.id))
    .where(eq(teamMembers.userId, auth.userId));

  return NextResponse.json(rows.map((w) => ({ ...w, createdAt: w.createdAt.toISOString() })));
}
