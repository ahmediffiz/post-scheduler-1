// Shared (client + server) upload limits and per-platform media checks.
import { getPlatformLimit } from "./platforms";

export const MB = 1024 * 1024;
export const MAX_IMAGE_SIZE = 20 * MB;
export const MAX_VIDEO_SIZE = 50 * MB;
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

const VIDEO_EXTENSIONS = ["mp4", "mov", "m4v", "webm", "quicktime"];

/** Best-effort media kind from a stored URL, for checks that only have the URL. */
export function isVideoUrl(url: string): boolean {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() || "";
  return VIDEO_EXTENSIONS.includes(ext);
}

/**
 * A mismatch that is certain to be rejected by the platform, as opposed to the
 * advisory list from getMediaWarnings().
 *
 * Returns a reason string, or null when the attachment set is publishable.
 * Checked before dispatching to a platform so the attempt fails with an
 * explanation instead of a raw API error — this is what used to surface as
 * "YouTube requires a video file (.mp4 or .mov)" only after the post ran.
 */
function blockerFromCounts(platform: string, videos: number, images: number): string | null {
  const lim = getPlatformLimit(platform);

  // maxImages === 0 marks a video-only network (YouTube, TikTok).
  if (lim.maxImages === 0 && lim.supportsVideo && videos === 0) {
    return `${lim.label} requires a video file (.mp4 or .mov) — attach one or deselect ${lim.label}.`;
  }
  if (videos > 0 && !lim.supportsVideo) {
    return `${lim.label} doesn't support video posts.`;
  }
  if (lim.maxImages > 0 && images > lim.maxImages) {
    return `${lim.label} allows at most ${lim.maxImages} image${lim.maxImages > 1 ? "s" : ""} (you attached ${images}).`;
  }
  return null;
}

/** Server-side check, where only the stored URLs are available. */
export function getMediaBlocker(mediaUrls: string[], platform: string): string | null {
  const videos = mediaUrls.filter(isVideoUrl).length;
  return blockerFromCounts(platform, videos, mediaUrls.length - videos);
}

/** Composer-side check, where the real mime types are known. */
export function getMediaBlockers(media: MediaLike[], platforms: string[]): string[] {
  const videos = media.filter((m) => m.mimeType.startsWith("video/")).length;
  const images = media.length - videos;
  return platforms
    .map((p) => blockerFromCounts(p, videos, images))
    .filter((b): b is string => b !== null);
}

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
