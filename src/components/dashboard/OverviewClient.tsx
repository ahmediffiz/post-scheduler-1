"use client";

import Link from "next/link";
import {
  Users,
  Eye,
  Heart,
  Send,
  Clock,
  FileText,
  TrendingUp,
  ArrowUpRight,
  Share2,
  CalendarDays,
  PenSquare,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";
import OverviewChart from "./OverviewChart";

interface Summary {
  totalFollowers: number;
  totalImpressions: number;
  totalEngagement: number;
  publishedCount: number;
  scheduledCount: number;
  draftCount: number;
  totalPosts: number;
  connectedChannels: number;
}

interface Post {
  id: number;
  content: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  platforms: string[];
  likes: number;
  comments: number;
  shares: number;
  impressions: number;
  createdAt: string;
  updatedAt: string;
}

interface Channel {
  id: number;
  platform: string;
  name: string;
  handle: string;
  connected: boolean;
  followers: number;
  createdAt: string;
}

interface AnalyticsEntry {
  id: number;
  date: string;
  platform: string;
  followers: number;
  impressions: number;
  engagement: number;
  clicks: number;
  createdAt: string;
}

function formatNumber(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return n.toString();
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const statusConfig: Record<string, { label: string; class: string }> = {
  published: { label: "Published", class: "bg-accent-500/15 text-accent-400" },
  scheduled: { label: "Scheduled", class: "bg-blue-500/15 text-blue-400" },
  draft: { label: "Draft", class: "bg-slate-500/15 text-slate-400" },
};

export default function OverviewClient({
  summary,
  posts,
  channels,
  analytics,
}: {
  summary: Summary;
  posts: Post[];
  channels: Channel[];
  analytics: AnalyticsEntry[];
}) {
  const statCards = [
    {
      label: "Total Followers",
      value: formatNumber(summary.totalFollowers),
      icon: Users,
      change: "+12.5%",
      trend: "up" as const,
      color: "from-purple-500/20 to-pink-500/20",
    },
    {
      label: "Total Impressions",
      value: formatNumber(summary.totalImpressions),
      icon: Eye,
      change: "+8.2%",
      trend: "up" as const,
      color: "from-blue-500/20 to-cyan-500/20",
    },
    {
      label: "Engagement",
      value: formatNumber(summary.totalEngagement),
      icon: Heart,
      change: "+15.3%",
      trend: "up" as const,
      color: "from-emerald-500/20 to-teal-500/20",
    },
    {
      label: "Scheduled Posts",
      value: summary.scheduledCount.toString(),
      icon: Clock,
      change: `${summary.draftCount} drafts`,
      trend: "neutral" as const,
      color: "from-orange-500/20 to-amber-500/20",
    },
  ];

  const recentPosts = posts.slice(0, 5);
  const connectedChannels = channels.filter((c) => c.connected);

  return (
    <div>
      {/* Page header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Welcome back! Here&apos;s your social media overview.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/dashboard/compose"
            className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500"
          >
            <PenSquare className="h-4 w-4" />
            New Post
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="glow-card group p-5"
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${stat.color}`}
              >
                <stat.icon className="h-5 w-5 text-white" />
              </div>
              {stat.trend === "up" && (
                <span className="flex items-center gap-0.5 text-xs font-medium text-accent-400">
                  <ArrowUpRight className="h-3 w-3" />
                  {stat.change}
                </span>
              )}
              {stat.trend === "neutral" && (
                <span className="text-xs text-slate-500">{stat.change}</span>
              )}
            </div>
            <div className="mt-4">
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="mt-0.5 text-sm text-slate-500">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Chart + channels */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Chart */}
        <div className="glow-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">
              Performance Overview
            </h2>
            <span className="text-xs text-slate-500">Last 30 days</span>
          </div>
          <OverviewChart analytics={analytics} />
        </div>

        {/* Connected channels */}
        <div className="glow-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Channels</h2>
            <Link
              href="/dashboard/channels"
              className="text-xs font-medium text-primary-400 hover:text-primary-300"
            >
              View All
            </Link>
          </div>
          <div className="space-y-3">
            {connectedChannels.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-3 transition-colors hover:bg-white/[0.04]"
              >
                <PlatformIcon platform={ch.platform} />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-white">
                    {ch.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{ch.handle}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-white">
                    {formatNumber(ch.followers)}
                  </p>
                  <p className="text-[10px] text-slate-500">followers</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent posts */}
      <div className="mt-6">
        <div className="glow-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Recent Posts</h2>
            <Link
              href="/dashboard/calendar"
              className="text-xs font-medium text-primary-400 hover:text-primary-300"
            >
              View Calendar
            </Link>
          </div>

          <div className="space-y-3">
            {recentPosts.map((post) => {
              const sc = statusConfig[post.status] || statusConfig.draft;
              return (
                <div
                  key={post.id}
                  className="flex flex-col gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center"
                >
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p className="line-clamp-2 text-sm text-slate-300">
                      {post.content}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${sc.class}`}
                      >
                        {sc.label}
                      </span>
                      <div className="flex gap-1">
                        {post.platforms.map((p) => (
                          <PlatformIcon key={p} platform={p} size="sm" />
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-600">
                        {post.scheduledAt
                          ? formatDate(post.scheduledAt)
                          : post.createdAt
                          ? formatDate(post.createdAt)
                          : ""}
                      </span>
                    </div>
                  </div>

                  {/* Stats (only for published) */}
                  {post.status === "published" && (
                    <div className="flex gap-4 text-center sm:gap-6">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {formatNumber(post.impressions)}
                        </p>
                        <p className="text-[10px] text-slate-500">views</p>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {formatNumber(post.likes)}
                        </p>
                        <p className="text-[10px] text-slate-500">likes</p>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {formatNumber(post.comments)}
                        </p>
                        <p className="text-[10px] text-slate-500">comments</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/dashboard/compose"
          className="glow-card flex items-center gap-4 p-5 transition-all hover:border-primary-500/30"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/20 to-purple-500/20">
            <PenSquare className="h-6 w-6 text-primary-400" />
          </div>
          <div>
            <p className="font-semibold text-white">Compose Post</p>
            <p className="text-xs text-slate-500">Create & schedule content</p>
          </div>
        </Link>
        <Link
          href="/dashboard/calendar"
          className="glow-card flex items-center gap-4 p-5 transition-all hover:border-blue-500/30"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
            <CalendarDays className="h-6 w-6 text-blue-400" />
          </div>
          <div>
            <p className="font-semibold text-white">View Calendar</p>
            <p className="text-xs text-slate-500">See your schedule</p>
          </div>
        </Link>
        <Link
          href="/dashboard/analytics"
          className="glow-card flex items-center gap-4 p-5 transition-all hover:border-emerald-500/30"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20">
            <TrendingUp className="h-6 w-6 text-emerald-400" />
          </div>
          <div>
            <p className="font-semibold text-white">Analytics</p>
            <p className="text-xs text-slate-500">Track performance</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
