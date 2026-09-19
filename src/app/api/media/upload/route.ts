import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { mediaFiles } from "@/db/schema";
import { maxSizeForMime } from "@/lib/media-limits";
import { requireApiUser } from "@/lib/auth";
import {
  ALLOWED_MEDIA_TYPES,
  getPublicStorageUrl,
  isStorageConfigured,
} from "@/lib/supabase-storage";

/**
 * Step 2 of direct upload: the browser has already PUT the file to Supabase
 * Storage (see /api/media/sign). This only records it — the file bytes never
 * pass through this route, so Vercel's request body limit doesn't apply.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "Media storage is not configured." }, { status: 503 });
  }

  try {
    const body = (await req.json()) as {
      path?: string;
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
    };
    const { path, fileName, mimeType, sizeBytes } = body;

    // Only accept paths inside the caller's own folder; the URL is built server-side.
    if (!path || !path.startsWith(`${auth.userId}/`) || path.includes("..")) {
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }
    if (!mimeType || !ALLOWED_MEDIA_TYPES.includes(mimeType)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    if (typeof sizeBytes !== "number" || sizeBytes <= 0 || sizeBytes > maxSizeForMime(mimeType)) {
      return NextResponse.json({ error: "File too large for its type." }, { status: 400 });
    }

    const url = getPublicStorageUrl(path);
    const name = (fileName || path.split("/").pop() || "upload").slice(0, 255);

    const [saved] = await db
      .insert(mediaFiles)
      .values({ userId: auth.userId, fileName: name, mimeType, sizeBytes, url })
      .returning();

    return NextResponse.json({ id: saved.id, url, fileName: name, mimeType, sizeBytes });
  } catch (error) {
    console.error("Upload record error:", error);
    return NextResponse.json({ error: "Could not save uploaded file" }, { status: 500 });
  }
}
