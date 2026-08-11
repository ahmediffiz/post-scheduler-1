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
    label: "Reddit", emoji: "🟠", hasIntegration: true, authType: "oauth",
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
    label: "Medium", emoji: "📝", hasIntegration: true, authType: "oauth",
  },
};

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
