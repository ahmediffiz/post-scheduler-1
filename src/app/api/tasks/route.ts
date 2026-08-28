import { db } from "@/db";
import { tasks, users, notifications, teamMembers } from "@/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { workspaceId } = await getTeamContext(auth.userId);
  const all = await db.select({
    id: tasks.id, postId: tasks.postId, title: tasks.title,
    description: tasks.description, status: tasks.status,
    dueDate: tasks.dueDate, createdAt: tasks.createdAt, updatedAt: tasks.updatedAt,
    assignedToId: tasks.assignedTo,
    assigneeName: users.firstName, assigneeLastName: users.lastName,
  }).from(tasks)
    .leftJoin(users, eq(tasks.assignedTo, users.id))
    .where(eq(tasks.workspaceId, workspaceId))
    .orderBy(desc(tasks.createdAt));

  return NextResponse.json(all.map(t => ({
    ...t,
    dueDate: t.dueDate?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    assignee: t.assigneeName ? `${t.assigneeName} ${t.assigneeLastName}` : null,
  })));
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { postId, assignedTo, title, description, dueDate } = await req.json();
  if (!title || !assignedTo) return NextResponse.json({ error: "title and assignedTo required" }, { status: 400 });

  const ctx = await getTeamContext(auth.userId);
  const [assigneeMembership] = await db.select().from(teamMembers)
    .where(and(eq(teamMembers.workspaceId, ctx.workspaceId), eq(teamMembers.userId, assignedTo))).limit(1);
  if (!assigneeMembership) {
    return NextResponse.json({ error: "assignedTo must be a member of your team" }, { status: 400 });
  }

  const [task] = await db.insert(tasks).values({
    postId, assignedTo, assignedBy: auth.userId, title, description,
    dueDate: dueDate ? new Date(dueDate) : null, workspaceId: ctx.workspaceId,
  }).returning();

  await db.insert(notifications).values({
    userId: assignedTo, type: "mention",
    title: "New task assigned",
    message: title,
    linkUrl: `/dashboard/team`,
  });

  return NextResponse.json(task, { status: 201 });
}
