import { readFile } from "fs/promises";
import { join } from "path";
import { getPublicAppUrl } from "./app-url";

const MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  gif: "image/gif", webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime",
};

export function getMimeType(url: string): string {
  const ext = url.split(".").pop()?.toLowerCase() || "";
  return MIME_TYPES[ext] || "application/octet-stream";
}

/** Loads an upload as bytes: downloads it if it is a Supabase Storage URL, else reads legacy local files off disk. */
export async function readLocalMedia(url: string): Promise<{ buffer: Buffer; mimeType: string }> {
  if (/^https?:\/\//i.test(url)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download media (${res.status})`);
    const buffer = Buffer.from(await res.arrayBuffer());
    const mimeType = res.headers.get("content-type")?.split(";")[0] || getMimeType(new URL(url).pathname);
    return { buffer, mimeType };
  }
  const filePath = join(process.cwd(), "public", url);
  const buffer = await readFile(filePath);
  return { buffer, mimeType: getMimeType(url) };
}

/**
 * Absolute, publicly-fetchable URL for a locally-stored upload — required by
 * platform APIs that take an image/video URL rather than raw bytes
 * (Instagram, Facebook, Pinterest, Threads, Discord embeds).
 */
export function getPublicMediaUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url; // already a public Supabase Storage URL
  const base = getPublicAppUrl();
  return `${base}${url.startsWith("/") ? url : `/${url}`}`;
}
