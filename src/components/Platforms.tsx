"use client";

import {
  XTwitterIcon, InstagramIcon, LinkedInIcon, FacebookIcon,
  YouTubeIcon, TikTokIcon, PinterestIcon, RedditIcon,
  DiscordIcon, ThreadsIcon, BlueskyIcon, MastodonIcon,
  SlackIcon, TelegramIcon, MediumIcon, WordPressIcon,
  DribbbleIcon, TwitchIcon,
} from "@/components/icons/SocialIcons";
import type { SVGProps } from "react";

const platforms: { name: string; icon: React.FC<SVGProps<SVGSVGElement>>; color: string }[] = [
  { name: "Instagram",    icon: InstagramIcon, color: "#E4405F" },
  { name: "X / Twitter",  icon: XTwitterIcon,  color: "#ffffff" },
  { name: "LinkedIn",     icon: LinkedInIcon,   color: "#0A66C2" },
  { name: "Facebook",     icon: FacebookIcon,   color: "#1877F2" },
  { name: "YouTube",      icon: YouTubeIcon,    color: "#FF0000" },
  { name: "TikTok",       icon: TikTokIcon,     color: "#ffffff" },
  { name: "Pinterest",    icon: PinterestIcon,  color: "#BD081C" },
  { name: "Reddit",       icon: RedditIcon,     color: "#FF4500" },
  { name: "Discord",      icon: DiscordIcon,    color: "#5865F2" },
  { name: "Threads",      icon: ThreadsIcon,    color: "#ffffff" },
  { name: "Bluesky",      icon: BlueskyIcon,    color: "#0085FF" },
  { name: "Mastodon",     icon: MastodonIcon,   color: "#6364FF" },
  { name: "Slack",        icon: SlackIcon,       color: "#4A154B" },
  { name: "Telegram",     icon: TelegramIcon,   color: "#26A5E4" },
  { name: "Medium",       icon: MediumIcon,     color: "#ffffff" },
  { name: "WordPress",    icon: WordPressIcon,  color: "#21759B" },
  { name: "Dribbble",     icon: DribbbleIcon,   color: "#EA4C89" },
  { name: "Twitch",       icon: TwitchIcon,     color: "#9146FF" },
];

function PlatformPill({
  name,
  icon: Icon,
  color,
}: {
  name: string;
  icon: React.FC<SVGProps<SVGSVGElement>>;
  color: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2.5 rounded-full border border-white/[0.08] bg-surface-card/60 px-5 py-2.5 backdrop-blur-sm transition-all hover:border-primary-500/30 hover:bg-surface-card">
      <Icon className="h-4 w-4" style={{ color }} />
      <span className="whitespace-nowrap text-sm font-medium text-slate-300">
        {name}
      </span>
    </div>
  );
}

export default function Platforms() {
  const doubled = [...platforms, ...platforms];

  return (
    <section id="platforms" className="relative overflow-hidden py-24">
      <div className="mx-auto max-w-7xl px-6 text-center">
        <div className="section-badge mx-auto">
          <span>📡</span>
          <span>Integrations</span>
        </div>
        <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl">
          Connect to <span className="gradient-text">20+ platforms</span>
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Manage all your social media channels from one unified dashboard. Publish
          everywhere with a single click.
        </p>
      </div>

      {/* Marquee Row 1 */}
      <div className="relative mt-14">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-32 bg-gradient-to-r from-surface to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-32 bg-gradient-to-l from-surface to-transparent" />
        <div className="flex animate-scroll-left gap-4">
          {doubled.map((p, i) => (
            <PlatformPill key={`${p.name}-${i}`} name={p.name} icon={p.icon} color={p.color} />
          ))}
        </div>
      </div>

      {/* Marquee Row 2 (reversed) */}
      <div className="relative mt-4">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-32 bg-gradient-to-r from-surface to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-32 bg-gradient-to-l from-surface to-transparent" />
        <div
          className="flex gap-4"
          style={{ animation: "scroll-left 35s linear infinite reverse" }}
        >
          {[...doubled].reverse().map((p, i) => (
            <PlatformPill key={`r-${p.name}-${i}`} name={p.name} icon={p.icon} color={p.color} />
          ))}
        </div>
      </div>
    </section>
  );
}
