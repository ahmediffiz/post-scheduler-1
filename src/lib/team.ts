import { db } from "@/db";
import { workspaces, teamMembers, users, posts, channels } from "@/db/schema";
import { eq, asc } from "drizzle-orm";

export type TeamRole = "admin" | "member";

export interface TeamContext {
  workspaceId: number;
  /** The account whose posts/channels/plan the whole team shares. */
  ownerId: number;
  role: TeamRole;
}

/**
 * Resolves the team a user belongs to, auto-provisioning a personal team
 * the first time they're seen (existing accounts predate this feature, so
 * this is a lazy self-heal rather than a one-time migration). All shared
 * data — posts, channels, plan/usage limits — is scoped to `ownerId`, the
 * account that owns the team, so every member works against the same set.
 */
export async function getTeamContext(userId: number): Promise<TeamContext> {
  const [row] = await db
    .select({ workspaceId: workspaces.id, ownerId: workspaces.ownerId, role: teamMembers.role })
    .from(teamMembers)
    .innerJoin(workspaces, eq(teamMembers.workspaceId, workspaces.id))
    .where(eq(teamMembers.userId, userId))
    .orderBy(asc(teamMembers.joinedAt))
    .limit(1);

  if (row) {
    return {
      workspaceId: row.workspaceId,
      ownerId: row.ownerId ?? userId,
      role: (row.role as TeamRole) === "admin" ? "admin" : "member",
    };
  }

  const [user] = await db.select({ firstName: users.firstName }).from(users).where(eq(users.id, userId)).limit(1);
  const slug = `team-${userId}-${Date.now().toString(36)}`;
  const [ws] = await db
    .insert(workspaces)
    .values({ name: user ? `${user.firstName}'s Team` : "My Team", slug, ownerId: userId })
    .returning();
  await db.insert(teamMembers).values({ workspaceId: ws.id, userId, role: "admin" });

  return { workspaceId: ws.id, ownerId: userId, role: "admin" };
}

/** Shorthand for callers that only need the shared-data scope, not the role. */
export async function getAccountOwnerId(userId: number): Promise<number> {
  return (await getTeamContext(userId)).ownerId;
}

/**
 * Each account belongs to one team at a time in this model. Before letting
 * someone accept an invite to a *different* team, check whether their
 * current membership is safe to drop:
 *  - no existing membership at all -> fine, nothing to do.
 *  - they're a solo admin of their own auto-provisioned team, and it has no
 *    other members and no posts/channels of its own -> it was never really
 *    "used", so silently release it (this is the common case: most invited
 *    users have only ever visited the dashboard, which lazily provisions an
 *    empty personal team before they ever touch it).
 *  - anything else (a real team with content, or membership in someone
 *    else's team) -> block, so real data never gets silently orphaned.
 */
export async function canJoinNewTeam(userId: number): Promise<{ ok: true } | { ok: false; reason: string }> {
  const [membership] = await db.select().from(teamMembers).where(eq(teamMembers.userId, userId)).limit(1);
  if (!membership) return { ok: true };

  if (membership.role !== "admin") {
    return { ok: false, reason: "You already belong to a team. Leave your current team before accepting a new invite." };
  }

  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, membership.workspaceId)).limit(1);
  if (!workspace || workspace.ownerId !== userId) {
    return { ok: false, reason: "You already belong to a team. Leave your current team before accepting a new invite." };
  }

  const [memberCount, ownPosts, ownChannels] = await Promise.all([
    db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.workspaceId, workspace.id)),
    db.select({ id: posts.id }).from(posts).where(eq(posts.userId, userId)).limit(1),
    db.select({ id: channels.id }).from(channels).where(eq(channels.userId, userId)).limit(1),
  ]);
  if (memberCount.length > 1 || ownPosts.length > 0 || ownChannels.length > 0) {
    return { ok: false, reason: "You already have a team with content. Leave it before accepting a new invite." };
  }

  // Safe to release — it's an untouched, solo default team.
  await db.delete(teamMembers).where(eq(teamMembers.id, membership.id));
  await db.delete(workspaces).where(eq(workspaces.id, workspace.id));
  return { ok: true };
}
