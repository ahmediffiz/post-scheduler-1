import { SOCIAL_ICON_MAP } from "@/components/icons/SocialIcons";

const platformConfig: Record<string, { label: string; bgClass: string }> = {
  twitter:   { label: "X / Twitter",  bgClass: "bg-slate-700/40" },
  instagram: { label: "Instagram",    bgClass: "bg-pink-600/20" },
  linkedin:  { label: "LinkedIn",     bgClass: "bg-blue-600/20" },
  facebook:  { label: "Facebook",     bgClass: "bg-blue-500/20" },
  youtube:   { label: "YouTube",      bgClass: "bg-red-600/20" },
  tiktok:    { label: "TikTok",       bgClass: "bg-slate-600/20" },
  reddit:    { label: "Reddit",       bgClass: "bg-orange-600/20" },
  pinterest: { label: "Pinterest",    bgClass: "bg-red-500/20" },
  discord:   { label: "Discord",      bgClass: "bg-indigo-600/20" },
  threads:   { label: "Threads",      bgClass: "bg-slate-600/20" },
  bluesky:   { label: "Bluesky",      bgClass: "bg-sky-500/20" },
  mastodon:  { label: "Mastodon",     bgClass: "bg-purple-600/20" },
  telegram:  { label: "Telegram",     bgClass: "bg-sky-600/20" },
  medium:    { label: "Medium",       bgClass: "bg-slate-600/20" },
  wordpress: { label: "WordPress",    bgClass: "bg-blue-700/20" },
  slack:     { label: "Slack",        bgClass: "bg-purple-700/20" },
  dribbble:  { label: "Dribbble",     bgClass: "bg-pink-500/20" },
  twitch:    { label: "Twitch",       bgClass: "bg-purple-500/20" },
};

export function getPlatformConfig(platform: string) {
  const cfg = platformConfig[platform];
  const iconEntry = SOCIAL_ICON_MAP[platform];
  return {
    label: cfg?.label || platform,
    bgClass: cfg?.bgClass || "bg-slate-600/20",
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
