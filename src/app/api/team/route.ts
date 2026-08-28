import { db } from "@/db";
import { workspaces } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

/** The caller's own team — name, id, and their role in it. */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ctx = await getTeamContext(auth.userId);
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, ctx.workspaceId)).limit(1);

  return NextResponse.json({
    id: ctx.workspaceId,
    name: workspace?.name || "My Team",
    ownerId: ctx.ownerId,
    role: ctx.role,
    isOwner: ctx.ownerId === auth.userId,
  });
}

/** Admin-only: rename the team. */
export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { name } = await req.json();
  if (!name || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const ctx = await getTeamContext(auth.userId);
  if (ctx.role !== "admin") {
    return NextResponse.json({ error: "Only team admins can rename the team" }, { status: 403 });
  }

  const [updated] = await db
    .update(workspaces)
    .set({ name: name.trim().slice(0, 255) })
    .where(eq(workspaces.id, ctx.workspaceId))
    .returning();

  return NextResponse.json({ id: updated.id, name: updated.name });
}
