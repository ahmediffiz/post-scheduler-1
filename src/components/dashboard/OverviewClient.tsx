"use client";

import Link from "next/link";
import { useTimeZone } from "./TimezoneProvider";
import { formatInTz } from "@/lib/timezone";
import {
  Users,
  Send,
  Clock,
  FileText,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  CalendarDays,
  PenSquare,
  TrendingUp,
} from "lucide-react";
import PlatformIcon from "./PlatformIcon";
import PlatformStatusList from "./PlatformStatusList";
import OverviewChart from "./OverviewChart";
import { FAILED_POST_STATUSES, type PlatformState } from "@/lib/post-status";

interface Summary {
  totalPosts: number;
  publishedCount: number;
  scheduledCount: number;
  draftCount: number;
  failedCount: number;
  partiallyFailedCount: number;
  connectedChannels: number;
  totalChannels: number;
}

interface Post {
  id: number;
  content: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  platforms: string[];
  createdAt: string;
  updatedAt: string;
  platformStates: PlatformState[];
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

interface DayActivity {
  date: string;
  created: number;
  published: number;
  scheduled: number;
  failed: number;
}

function formatDate(dateStr: string, timeZone: string): string {
  return formatInTz(dateStr, timeZone, {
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
  failed: { label: "Failed", class: "bg-red-500/15 text-red-400" },
  partially_failed: { label: "Partially failed", class: "bg-amber-500/15 text-amber-400" },
};

/** Sum of a field over the last N days (excluding today) vs the N days before that. */
function weekOverWeek(days: DayActivity[], field: "published" | "created") {
  const last7 = days.slice(-7).reduce((s, d) => s + d[field], 0);
  const prev7 = days.slice(-14, -7).reduce((s, d) => s + d[field], 0);
  const delta = last7 - prev7;
  return { last7, delta };
}

export default function OverviewClient({
  summary,
  posts,
  channels,
  postsOverTime,
}: {
  summary: Summary;
  posts: Post[];
  channels: Channel[];
  postsOverTime: DayActivity[];
}) {
  const { timeZone } = useTimeZone();
  const publishedTrend = weekOverWeek(postsOverTime, "published");

  const statCards = [
    {
      label: "Connected Channels",
      value: `${summary.connectedChannels}/${summary.totalChannels}`,
      icon: Users,
      sub: summary.totalChannels === 0 ? "None connected yet" : "active channels",
      color: "from-purple-500/20 to-pink-500/20",
    },
    {
      label: "Published Posts",
      value: summary.publishedCount.toString(),
      icon: Send,
      sub: `${Math.abs(publishedTrend.delta)} ${publishedTrend.delta >= 0 ? "more" : "fewer"} this week`,
      trendUp: publishedTrend.delta >= 0,
      color: "from-emerald-500/20 to-teal-500/20",
    },
    {
      label: "Scheduled Posts",
      value: summary.scheduledCount.toString(),
      icon: Clock,
      sub: `${summary.draftCount} drafts`,
      color: "from-blue-500/20 to-cyan-500/20",
    },
    {
      label: "Failed Posts",
      value: summary.failedCount.toString(),
      icon: AlertTriangle,
      sub:
        summary.failedCount === 0
          ? "all clear"
          : summary.partiallyFailedCount > 0
          ? `${summary.partiallyFailedCount} partially · view errors →`
          : "view errors →",
      warn: summary.failedCount > 0,
      href: summary.failedCount > 0 ? "/dashboard/queue?status=failed" : undefined,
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
        {statCards.map((stat) => {
          const card = (
          <div
            className={`glow-card group h-full p-5 ${"href" in stat && stat.href ? "transition-colors hover:border-red-500/30" : ""}`}
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${stat.color}`}
              >
                <stat.icon className={`h-5 w-5 ${stat.warn ? "text-red-400" : "text-white"}`} />
              </div>
              {"trendUp" in stat && (
                <span className={`flex items-center gap-0.5 text-xs font-medium ${stat.trendUp ? "text-accent-400" : "text-red-400"}`}>
                  {stat.trendUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                </span>
              )}
            </div>
            <div className="mt-4">
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="mt-0.5 text-sm text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-xs ${stat.warn ? "text-red-400" : "text-slate-600"}`}>{stat.sub}</p>
            </div>
          </div>
          );
          return "href" in stat && stat.href ? (
            <Link key={stat.label} href={stat.href}>{card}</Link>
          ) : (
            <div key={stat.label}>{card}</div>
          );
        })}
      </div>

      {/* Chart + channels */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Chart */}
        <div className="glow-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">
              Posting Activity
            </h2>
            <span className="text-xs text-slate-500">Last 30 days</span>
          </div>
          <OverviewChart postsOverTime={postsOverTime} />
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
          {connectedChannels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] p-4 text-center">
              <p className="text-xs text-slate-400">No channels connected yet.</p>
              <Link
                href="/dashboard/channels"
                className="mt-2 inline-block text-xs font-medium text-primary-400 hover:text-primary-300"
              >
                Connect a channel →
              </Link>
            </div>
          ) : (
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
                </div>
              ))}
            </div>
          )}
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

          {recentPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <TrendingUp className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm text-slate-500">No posts yet.</p>
              <Link
                href="/dashboard/compose"
                className="mt-1 text-xs font-medium text-primary-400 hover:text-primary-300"
              >
                Create your first post →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recentPosts.map((post) => {
                const sc = statusConfig[post.status] || statusConfig.draft;
                return (
                  <div
                    key={post.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center"
                  >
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
                        {!(post.status === "published" || FAILED_POST_STATUSES.includes(post.status)) && (
                          <div className="flex gap-1">
                            {post.platforms.map((p) => (
                              <PlatformIcon key={p} platform={p} size="sm" />
                            ))}
                          </div>
                        )}
                        <span className="text-[11px] text-slate-600">
                          {post.scheduledAt
                            ? formatDate(post.scheduledAt, timeZone)
                            : post.createdAt
                            ? formatDate(post.createdAt, timeZone)
                            : ""}
                        </span>
                      </div>
                      {(post.status === "published" || FAILED_POST_STATUSES.includes(post.status)) && (
                        <div className="mt-2">
                          <PlatformStatusList postId={post.id} states={post.platformStates} compact />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
            <FileText className="h-6 w-6 text-emerald-400" />
          </div>
          <div>
            <p className="font-semibold text-white">Analytics</p>
            <p className="text-xs text-slate-500">Track your posting activity</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
