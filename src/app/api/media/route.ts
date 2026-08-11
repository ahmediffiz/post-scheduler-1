import { db } from "@/db";
import { mediaFiles } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  const files = await db
    .select()
    .from(mediaFiles)
    .orderBy(desc(mediaFiles.createdAt))
    .limit(50);

  return NextResponse.json(files);
}
