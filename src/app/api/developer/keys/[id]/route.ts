import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/** Revoke an API key */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.update(apiKeys).set({ revoked: true }).where(eq(apiKeys.id, parseInt(id)));
  return NextResponse.json({ success: true });
}
