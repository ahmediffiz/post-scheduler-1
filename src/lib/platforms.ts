export interface PlatformLimits {
  maxChars: number;
  maxImages: number;
  maxVideoSizeMB: number;
  supportsVideo: boolean;
  label: string;
  emoji: string;
  /** OAuth or bot-token based connection available */
  hasIntegration: boolean;
  /** "oauth" | "bot_token" | "app_password" */
  authType: string;
  /**
   * Set when the platform's API is closed to us and the integration cannot
   * work, whatever the credentials say. The publisher code is kept so the
   * platform can be restored by clearing this field if access reopens.
   */
  retiredReason?: string;
}

export const PLATFORM_LIMITS: Record<string, PlatformLimits> = {
  twitter: {
    maxChars: 280, maxImages: 4, maxVideoSizeMB: 512, supportsVideo: true,
    label: "X / Twitter", emoji: "𝕏", hasIntegration: true, authType: "oauth",
  },
  instagram: {
    maxChars: 2200, maxImages: 10, maxVideoSizeMB: 650, supportsVideo: true,
    label: "Instagram", emoji: "📸", hasIntegration: true, authType: "oauth",
  },
  linkedin: {
    maxChars: 3000, maxImages: 9, maxVideoSizeMB: 200, supportsVideo: true,
    label: "LinkedIn", emoji: "💼", hasIntegration: true, authType: "oauth",
  },
  facebook: {
    maxChars: 63206, maxImages: 10, maxVideoSizeMB: 1024, supportsVideo: true,
    label: "Facebook", emoji: "📘", hasIntegration: true, authType: "oauth",
  },
  youtube: {
    maxChars: 5000, maxImages: 0, maxVideoSizeMB: 12288, supportsVideo: true,
    label: "YouTube", emoji: "▶️", hasIntegration: true, authType: "oauth",
  },
  tiktok: {
    maxChars: 2200, maxImages: 0, maxVideoSizeMB: 287, supportsVideo: true,
    label: "TikTok", emoji: "🎵", hasIntegration: true, authType: "oauth",
  },
  pinterest: {
    maxChars: 500, maxImages: 1, maxVideoSizeMB: 2048, supportsVideo: true,
    label: "Pinterest", emoji: "📌", hasIntegration: true, authType: "oauth",
  },
  reddit: {
    maxChars: 40000, maxImages: 20, maxVideoSizeMB: 1024, supportsVideo: true,
    label: "Reddit", emoji: "🟠", hasIntegration: false, authType: "oauth",
    // Reddit stopped accepting new public API applications on 2026-10-31 and
    // closes public access in March 2027. Commercial use needs a separate
    // agreement regardless of the free tier's rate limit.
    retiredReason: "Reddit has closed its API to new applications.",
  },
  discord: {
    maxChars: 2000, maxImages: 10, maxVideoSizeMB: 100, supportsVideo: true,
    label: "Discord", emoji: "💬", hasIntegration: true, authType: "oauth",
  },
  threads: {
    maxChars: 500, maxImages: 10, maxVideoSizeMB: 200, supportsVideo: true,
    label: "Threads", emoji: "🧵", hasIntegration: true, authType: "oauth",
  },
  mastodon: {
    maxChars: 500, maxImages: 4, maxVideoSizeMB: 40, supportsVideo: true,
    label: "Mastodon", emoji: "🐘", hasIntegration: true, authType: "oauth",
  },
  bluesky: {
    maxChars: 300, maxImages: 4, maxVideoSizeMB: 50, supportsVideo: true,
    label: "Bluesky", emoji: "🦋", hasIntegration: true, authType: "app_password",
  },
  telegram: {
    maxChars: 4096, maxImages: 10, maxVideoSizeMB: 50, supportsVideo: true,
    label: "Telegram", emoji: "✈️", hasIntegration: true, authType: "bot_token",
  },
  medium: {
    maxChars: 100000, maxImages: 20, maxVideoSizeMB: 0, supportsVideo: false,
    label: "Medium", emoji: "📝", hasIntegration: false, authType: "oauth",
    // Medium no longer issues integration tokens or allows new integrations.
    retiredReason: "Medium has discontinued its publishing API.",
  },
};

/** Platforms whose API is closed to us — never offered for connecting or posting. */
export function isPlatformRetired(platform: string): boolean {
  return !!PLATFORM_LIMITS[platform]?.retiredReason;
}

export function getPlatformRetiredReason(platform: string): string | null {
  return PLATFORM_LIMITS[platform]?.retiredReason ?? null;
}

/** The platforms actually on offer, in display order. */
export const ACTIVE_PLATFORMS = Object.keys(PLATFORM_LIMITS).filter((p) => !isPlatformRetired(p));

export function getPlatformLimit(platform: string): PlatformLimits {
  return (
    PLATFORM_LIMITS[platform] || {
      maxChars: 5000, maxImages: 4, maxVideoSizeMB: 100, supportsVideo: false,
      label: platform, emoji: "🔗", hasIntegration: false, authType: "none",
    }
  );
}

export function getStrictestCharLimit(platforms: string[]): number {
  if (platforms.length === 0) return 5000;
  return Math.min(...platforms.map((p) => getPlatformLimit(p).maxChars));
}
