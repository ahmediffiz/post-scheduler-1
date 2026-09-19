import { IMAGE_MAX_DIMENSION, IMAGE_TARGET_BYTES } from "./media-limits";

const COMPRESSIBLE = ["image/jpeg", "image/png", "image/webp"];

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Downscales (max 2000px) and re-encodes large images as JPEG so they fit every
 * platform. Small images pass through untouched; GIFs are never touched
 * (would lose animation). Falls back to the original file on any failure.
 */
export async function compressImage(file: File, targetBytes = IMAGE_TARGET_BYTES): Promise<File> {
  if (!COMPRESSIBLE.includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, IMAGE_MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= targetBytes) {
      bitmap.close();
      return file;
    }

    let w = Math.round(bitmap.width * scale);
    let h = Math.round(bitmap.height * scale);
    let best: Blob | null = null;

    for (let attempt = 0; attempt < 4; attempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#fff"; // JPEG has no alpha
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);

      for (const q of [0.85, 0.75, 0.65, 0.5]) {
        const blob = await toBlob(canvas, q);
        if (!blob) continue;
        if (!best || blob.size < best.size) best = blob;
        if (blob.size <= targetBytes) {
          bitmap.close();
          return finish(file, blob);
        }
      }
      w = Math.round(w * 0.8);
      h = Math.round(h * 0.8);
    }
    bitmap.close();
    return best && best.size < file.size ? finish(file, best) : file;
  } catch {
    return file;
  }
}

function finish(original: File, blob: Blob): File {
  const base = original.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}
