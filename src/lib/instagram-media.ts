import crypto from "crypto";
import sharp, { type Metadata } from "sharp";
import { readLocalMedia } from "./media";
import { isStorageConfigured, uploadToStorage } from "./supabase-storage";

// Instagram's Content Publishing API image limits.
const MIN_ASPECT_RATIO = 4 / 5; // portrait 4:5
const MAX_ASPECT_RATIO = 1.91; // landscape 1.91:1
const ASPECT_TOLERANCE = 0.01;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_WIDTH = 1440;

/**
 * Returns a URL Instagram will accept for an image post: a publicly hosted
 * JPEG within Instagram's aspect-ratio and size limits. Anything that isn't
 * already a public JPEG (PNG/WebP/GIF, oversized files, or legacy uploads
 * served from the app itself) is converted with sharp and re-uploaded to
 * the public Supabase bucket. Throws a clear error for an aspect ratio
 * Instagram would reject, since that needs a crop the user should choose.
 */
export async function prepareInstagramImage(mediaUrl: string): Promise<string> {
  const { buffer } = await readLocalMedia(mediaUrl);

  let meta: Metadata;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    throw new Error("Instagram could not use this image — the file isn't a readable image.");
  }

  // EXIF orientations 5–8 are rotated 90°, so the displayed width/height swap.
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = (rotated ? meta.height : meta.width) ?? 0;
  const height = (rotated ? meta.width : meta.height) ?? 0;
  if (!width || !height) {
    throw new Error("Instagram could not use this image — its dimensions couldn't be read.");
  }

  const ratio = width / height;
  if (ratio < MIN_ASPECT_RATIO - ASPECT_TOLERANCE || ratio > MAX_ASPECT_RATIO + ASPECT_TOLERANCE) {
    throw new Error(
      `Instagram only accepts images between 4:5 (portrait) and 1.91:1 (landscape). ` +
        `This image is ${width}×${height} (${ratio.toFixed(2)}:1) — crop it and try again.`
    );
  }

  const isPublicUrl = /^https?:\/\//i.test(mediaUrl);
  if (meta.format === "jpeg" && buffer.length <= MAX_IMAGE_BYTES && isPublicUrl) {
    return mediaUrl;
  }

  if (!isStorageConfigured()) {
    throw new Error(
      "Instagram needs a publicly hosted JPEG, but media storage isn't configured to host the converted image."
    );
  }

  const jpeg = await sharp(buffer)
    .rotate() // apply EXIF orientation before it's stripped
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .flatten({ background: "#ffffff" }) // JPEG has no transparency
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();

  return uploadToStorage(`instagram/${crypto.randomUUID()}.jpg`, jpeg, "image/jpeg");
}
