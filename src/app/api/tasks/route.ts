import { db } from "@/db";
import { tasks, users, notifications } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const assignedTo = req.nextUrl.searchParams.get("assignedTo");
  const status = req.nextUrl.searchParams.get("status");

  let query = db.select({
    id: tasks.id, postId: tasks.postId, title: tasks.title,
    description: tasks.description, status: tasks.status,
    dueDate: tasks.dueDate, createdAt: tasks.createdAt, updatedAt: tasks.updatedAt,
    assignedToId: tasks.assignedTo,
    assigneeName: users.firstName, assigneeLastName: users.lastName,
  }).from(tasks).leftJoin(users, eq(tasks.assignedTo, users.id)).orderBy(desc(tasks.createdAt)).$dynamic();

  if (assignedTo) query = query.where(eq(tasks.assignedTo, parseInt(assignedTo)));
  if (status) query = query.where(eq(tasks.status, status));

  const all = await query;
  return NextResponse.json(all.map(t => ({
    ...t,
    dueDate: t.dueDate?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    assignee: t.assigneeName ? `${t.assigneeName} ${t.assigneeLastName}` : null,
  })));
}

export async function POST(req: NextRequest) {
  const { postId, assignedTo, assignedBy, title, description, dueDate, workspaceId } = await req.json();
  if (!title || !assignedTo) return NextResponse.json({ error: "title and assignedTo required" }, { status: 400 });

  const [task] = await db.insert(tasks).values({
    postId, assignedTo, assignedBy, title, description,
    dueDate: dueDate ? new Date(dueDate) : null, workspaceId,
  }).returning();

  // Notify assignee
  await db.insert(notifications).values({
    userId: assignedTo, type: "mention",
    title: "New task assigned",
    message: title,
    linkUrl: `/dashboard/team`,
  });

  return NextResponse.json(task, { status: 201 });
}
