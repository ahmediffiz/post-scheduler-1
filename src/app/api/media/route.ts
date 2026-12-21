import { db } from "@/db";
import { mediaFiles } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/lib/api-guard";

export async function GET(req: NextRequest) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;

  // Unscoped, this returned the 50 most recent uploads across every account —
  // other customers' media URLs, readable by anyone who called it.
  const files = await db
    .select()
    .from(mediaFiles)
    .where(eq(mediaFiles.userId, auth.ownerId))
    .orderBy(desc(mediaFiles.createdAt))
    .limit(50);

  return NextResponse.json(files);
}
