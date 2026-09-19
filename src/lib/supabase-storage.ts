/**
 * Minimal Supabase Storage client (REST) used to hand the browser a signed
 * upload URL so files go straight to Supabase, bypassing Vercel's ~4.5MB
 * serverless request body limit.
 */
import { MAX_MEDIA_SIZE } from "./media-limits";

export { MAX_MEDIA_SIZE };
export const MEDIA_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "media";
export const ALLOWED_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/quicktime",
];

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export function extForMime(mime: string): string {
  return EXT_BY_TYPE[mime] || "bin";
}

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export function isStorageConfigured(): boolean {
  return config() !== null;
}

function headers(key: string) {
  return { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": "application/json" };
}

let bucketReady = false;

/** Creates the public bucket on first use (no-op if it already exists). */
async function ensureBucket(url: string, key: string) {
  if (bucketReady) return;
  const settings = {
    public: true,
    file_size_limit: MAX_MEDIA_SIZE,
    allowed_mime_types: ALLOWED_MEDIA_TYPES,
  };
  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: headers(key),
    body: JSON.stringify({ id: MEDIA_BUCKET, name: MEDIA_BUCKET, ...settings }),
  });
  if (!res.ok) {
    const body = await res.text();
    if (!/already exists|Duplicate/i.test(body)) {
      throw new Error(`Could not create storage bucket "${MEDIA_BUCKET}": ${res.status} ${body}`);
    }
    // Bucket exists: make sure its size limit / public flag match current settings.
    const upd = await fetch(`${url}/storage/v1/bucket/${MEDIA_BUCKET}`, {
      method: "PUT",
      headers: headers(key),
      body: JSON.stringify(settings),
    });
    if (!upd.ok) console.error("Could not update bucket settings:", upd.status, await upd.text());
  }
  bucketReady = true;
}

export function getPublicStorageUrl(path: string): string {
  const c = config();
  if (!c) throw new Error("Supabase storage is not configured");
  return `${c.url}/storage/v1/object/public/${MEDIA_BUCKET}/${path}`;
}

/** Returns a one-time signed URL the browser can PUT the file to. */
export async function createSignedUploadUrl(path: string): Promise<{ signedUrl: string }> {
  const c = config();
  if (!c) throw new Error("Supabase storage is not configured");
  await ensureBucket(c.url, c.key);

  const res = await fetch(`${c.url}/storage/v1/object/upload/sign/${MEDIA_BUCKET}/${path}`, {
    method: "POST",
    headers: headers(c.key),
    body: "{}",
  });
  if (!res.ok) {
    throw new Error(`Supabase signed URL failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { url: string };
  const rel = data.url.startsWith("/") ? data.url : `/${data.url}`;
  return { signedUrl: `${c.url}/storage/v1${rel}` };
}
