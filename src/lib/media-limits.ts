// Shared (client + server) upload limits and per-platform media checks.
import { getPlatformLimit } from "./platforms";

export const MB = 1024 * 1024;
export const MAX_IMAGE_SIZE = 20 * MB;
export const MAX_VIDEO_SIZE = 150 * MB;
/** Largest single object the bucket accepts (must cover the biggest type). */
export const MAX_MEDIA_SIZE = Math.max(MAX_IMAGE_SIZE, MAX_VIDEO_SIZE);

/** Client-side image compression targets. */
export const IMAGE_TARGET_BYTES = 4 * MB;
export const IMAGE_MAX_DIMENSION = 2000;

export function maxSizeForMime(mime: string): number {
  return mime.startsWith("video/") ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
}

/** Approximate per-image size caps enforced by each network's API (MB). */
export const PLATFORM_IMAGE_LIMIT_MB: Record<string, number> = {
  twitter: 5, instagram: 8, linkedin: 10, facebook: 10, pinterest: 20,
  reddit: 20, discord: 10, threads: 8, mastodon: 16, bluesky: 1,
  telegram: 10, medium: 25,
};

export interface MediaLike {
  mimeType: string;
  sizeBytes?: number;
  fileName: string;
}

const fmt = (bytes: number) => `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)}MB`;

/** Human-readable problems that would make publishing to these platforms fail. */
export function getMediaWarnings(media: MediaLike[], platforms: string[]): string[] {
  const warnings: string[] = [];
  const images = media.filter((m) => m.mimeType.startsWith("image/"));
  const videos = media.filter((m) => m.mimeType.startsWith("video/"));

  for (const p of platforms) {
    const lim = getPlatformLimit(p);
    const name = lim.label;

    if (videos.length > 0 && !lim.supportsVideo) {
      warnings.push(`${name} doesn't support video.`);
    }
    for (const v of videos) {
      if (lim.supportsVideo && v.sizeBytes && v.sizeBytes > lim.maxVideoSizeMB * MB) {
        warnings.push(`${v.fileName} (${fmt(v.sizeBytes)}) exceeds ${name}'s ${lim.maxVideoSizeMB}MB video limit.`);
      }
    }
    if (images.length > 0 && lim.maxImages === 0) {
      warnings.push(`${name} only supports video posts, not images.`);
    } else if (images.length > lim.maxImages && lim.maxImages > 0) {
      warnings.push(`${name} allows at most ${lim.maxImages} image${lim.maxImages > 1 ? "s" : ""} (you attached ${images.length}).`);
    }
    const imgCap = PLATFORM_IMAGE_LIMIT_MB[p];
    if (imgCap) {
      for (const i of images) {
        if (i.sizeBytes && i.sizeBytes > imgCap * MB) {
          warnings.push(`${i.fileName} (${fmt(i.sizeBytes)}) exceeds ${name}'s ~${imgCap}MB image limit.`);
        }
      }
    }
  }
  return warnings;
}
