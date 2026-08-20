import { SOCIAL_ICON_MAP } from "@/components/icons/SocialIcons";
import { PLATFORM_LIMITS } from "@/lib/platforms";

// Background tint per platform — purely cosmetic. Platform *labels* come
// from PLATFORM_LIMITS (lib/platforms.ts), the single source of truth for
// which platforms the app actually supports, so this never drifts into
// listing platforms that can't be connected.
const bgClassByPlatform: Record<string, string> = {
  twitter:   "bg-slate-700/40",
  instagram: "bg-pink-600/20",
  linkedin:  "bg-blue-600/20",
  facebook:  "bg-blue-500/20",
  youtube:   "bg-red-600/20",
  tiktok:    "bg-slate-600/20",
  reddit:    "bg-orange-600/20",
  pinterest: "bg-red-500/20",
  discord:   "bg-indigo-600/20",
  threads:   "bg-slate-600/20",
  bluesky:   "bg-sky-500/20",
  mastodon:  "bg-purple-600/20",
  telegram:  "bg-sky-600/20",
  medium:    "bg-slate-600/20",
};

export function getPlatformConfig(platform: string) {
  const iconEntry = SOCIAL_ICON_MAP[platform];
  return {
    label: PLATFORM_LIMITS[platform]?.label || platform,
    bgClass: bgClassByPlatform[platform] || "bg-slate-600/20",
    brandColor: iconEntry?.color || "#64748b",
  };
}

export default function PlatformIcon({
  platform,
  size = "md",
}: {
  platform: string;
  size?: "sm" | "md" | "lg";
}) {
  const config = getPlatformConfig(platform);
  const iconEntry = SOCIAL_ICON_MAP[platform];

  const sizeMap = {
    sm: { container: "h-6 w-6", icon: "h-3 w-3" },
    md: { container: "h-8 w-8", icon: "h-4 w-4" },
    lg: { container: "h-10 w-10", icon: "h-5 w-5" },
  };

  const s = sizeMap[size];

  if (iconEntry) {
    const IconComponent = iconEntry.icon;
    return (
      <div
        className={`flex items-center justify-center rounded-lg ${config.bgClass} ${s.container}`}
        title={config.label}
      >
        <IconComponent className={s.icon} style={{ color: iconEntry.color }} />
      </div>
    );
  }

  // Fallback for unknown platforms
  return (
    <div
      className={`flex items-center justify-center rounded-lg bg-slate-600/20 ${s.container} text-xs text-slate-400`}
      title={config.label}
    >
      {platform.charAt(0).toUpperCase()}
    </div>
  );
}
