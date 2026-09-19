import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { maxSizeForMime } from "@/lib/media-limits";
import { requireApiUser } from "@/lib/auth";
import {
  ALLOWED_MEDIA_TYPES,
  createSignedUploadUrl,
  extForMime,
  getPublicStorageUrl,
  isStorageConfigured,
} from "@/lib/supabase-storage";

/** Step 1 of direct upload: validate metadata and return a signed Supabase upload URL. */
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  if (!isStorageConfigured()) {
    return NextResponse.json(
      { error: "Media storage is not configured (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)." },
      { status: 503 }
    );
  }

  let body: { mimeType?: string; sizeBytes?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { mimeType, sizeBytes } = body;
  if (!mimeType || !ALLOWED_MEDIA_TYPES.includes(mimeType)) {
    return NextResponse.json({ error: "Unsupported file type. Use JPG, PNG, GIF, WEBP or MP4." }, { status: 400 });
  }
  if (typeof sizeBytes !== "number" || sizeBytes <= 0 || sizeBytes > maxSizeForMime(mimeType)) {
    return NextResponse.json({ error: `File too large. Max ${mimeType.startsWith("video/") ? "150MB for videos" : "20MB for images"}.` }, { status: 400 });
  }

  try {
    const path = `${auth.userId}/${uuid()}.${extForMime(mimeType)}`;
    const { signedUrl } = await createSignedUploadUrl(path);
    return NextResponse.json({ path, signedUrl, publicUrl: getPublicStorageUrl(path) });
  } catch (error) {
    console.error("Media sign error:", error);
    return NextResponse.json({ error: "Could not prepare upload. Check storage configuration." }, { status: 500 });
  }
}
