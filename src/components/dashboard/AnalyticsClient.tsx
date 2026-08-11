"use client";

import { useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Eye,
  Heart,
  MessageSquare,
  Share2,
  TrendingUp,
  Users,
  MousePointer,
  ArrowUpRight,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";

interface Post {
  id: number;
  content: string;
  status: string;
  platforms: string[];
  likes: number;
  comments: number;
  shares: number;
  impressions: number;
}

interface Channel {
  id: number;
  platform: string;
  name: string;
  handle: string;
  connected: boolean;
  followers: number;
}

interface AnalyticsEntry {
  id: number;
  date: string;
  platform: string;
  followers: number;
  impressions: number;
  engagement: number;
  clicks: number;
}

const COLORS = ["#8b5cf6", "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#ec4899"];

function formatNumber(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return n.toString();
}

export default function AnalyticsClient({
  posts,
  channels,
  analytics,
}: {
  posts: Post[];
  channels: Channel[];
  analytics: AnalyticsEntry[];
}) {
  const [timeRange, setTimeRange] = useState<"7d" | "14d" | "30d">("14d");

  const published = posts.filter((p) => p.status === "published");
  const totalImpressions = published.reduce((s, p) => s + p.impressions, 0);
  const totalLikes = published.reduce((s, p) => s + p.likes, 0);
  const totalComments = published.reduce((s, p) => s + p.comments, 0);
  const totalShares = published.reduce((s, p) => s + p.shares, 0);
  const totalFollowers = channels.reduce((s, c) => s + c.followers, 0);
  const totalEngagement = totalLikes + totalComments + totalShares;
  const engagementRate =
    totalImpressions > 0
      ? ((totalEngagement / totalImpressions) * 100).toFixed(1)
      : "0";

  // Aggregate analytics by date
  const daysToShow = timeRange === "7d" ? 7 : timeRange === "14d" ? 14 : 30;

  const chartData = useMemo(() => {
    const byDate = new Map<
      string,
      { impressions: number; engagement: number; clicks: number; followers: number }
    >();
    for (const a of analytics) {
      const dateKey = new Date(a.date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const existing = byDate.get(dateKey) || {
        impressions: 0,
        engagement: 0,
        clicks: 0,
        followers: 0,
      };
      existing.impressions += a.impressions;
      existing.engagement += a.engagement;
      existing.clicks += a.clicks;
      existing.followers += a.followers;
      byDate.set(dateKey, existing);
    }

    return Array.from(byDate.entries())
      .map(([date, data]) => ({ date, ...data }))
      .reverse()
      .slice(-daysToShow);
  }, [analytics, daysToShow]);

  // Platform distribution
  const platformStats = useMemo(() => {
    const map = new Map<string, { impressions: number; engagement: number }>();
    for (const a of analytics) {
      const existing = map.get(a.platform) || { impressions: 0, engagement: 0 };
      existing.impressions += a.impressions;
      existing.engagement += a.engagement;
      map.set(a.platform, existing);
    }
    return Array.from(map.entries())
      .map(([platform, data]) => ({
        platform,
        label: getPlatformConfig(platform).label,
        ...data,
      }))
      .sort((a, b) => b.impressions - a.impressions);
  }, [analytics]);

  // Top posts
  const topPosts = [...published]
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 5);

  const statCards = [
    {
      label: "Total Impressions",
      value: formatNumber(totalImpressions),
      icon: Eye,
      change: "+12.4%",
      color: "from-purple-500/20 to-pink-500/20",
    },
    {
      label: "Total Engagement",
      value: formatNumber(totalEngagement),
      icon: Heart,
      change: "+18.2%",
      color: "from-emerald-500/20 to-teal-500/20",
    },
    {
      label: "Engagement Rate",
      value: engagementRate + "%",
      icon: TrendingUp,
      change: "+2.1%",
      color: "from-blue-500/20 to-cyan-500/20",
    },
    {
      label: "Total Followers",
      value: formatNumber(totalFollowers),
      icon: Users,
      change: "+8.7%",
      color: "from-orange-500/20 to-amber-500/20",
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track your social media performance across all channels.
          </p>
        </div>
        <div className="flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
          {(["7d", "14d", "30d"] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                timeRange === range
                  ? "bg-primary-600 text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {range === "7d" ? "7 Days" : range === "14d" ? "14 Days" : "30 Days"}
            </button>
          ))}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <div key={stat.label} className="glow-card p-5">
            <div className="flex items-center justify-between">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${stat.color}`}
              >
                <stat.icon className="h-5 w-5 text-white" />
              </div>
              <span className="flex items-center gap-0.5 text-xs font-medium text-accent-400">
                <ArrowUpRight className="h-3 w-3" />
                {stat.change}
              </span>
            </div>
            <div className="mt-4">
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="mt-0.5 text-sm text-slate-500">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main chart */}
      <div className="mt-6 glow-card p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">
          Impressions & Engagement
        </h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="aImpr" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="aEng" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="aClicks" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis
                dataKey="date"
                tick={{ fill: "#64748b", fontSize: 11 }}
                axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#64748b", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={50}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1a1333",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "12px",
                  boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
                }}
                labelStyle={{ color: "#fff", fontWeight: 600, marginBottom: 4 }}
                itemStyle={{ color: "#94a3b8", fontSize: 12 }}
              />
              <Area
                type="monotone"
                dataKey="impressions"
                stroke="#8b5cf6"
                strokeWidth={2}
                fill="url(#aImpr)"
                name="Impressions"
              />
              <Area
                type="monotone"
                dataKey="engagement"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#aEng)"
                name="Engagement"
              />
              <Area
                type="monotone"
                dataKey="clicks"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#aClicks)"
                name="Clicks"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Platform breakdown */}
        <div className="glow-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">
            Platform Performance
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformStats} layout="vertical">
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.04)"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  dataKey="label"
                  type="category"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={80}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1a1333",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: "12px",
                  }}
                  labelStyle={{ color: "#fff", fontWeight: 600 }}
                  itemStyle={{ color: "#94a3b8", fontSize: 12 }}
                />
                <Bar dataKey="impressions" fill="#8b5cf6" radius={[0, 6, 6, 0]} name="Impressions" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top posts */}
        <div className="glow-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">
            Top Performing Posts
          </h2>
          <div className="space-y-3">
            {topPosts.map((post, idx) => (
              <div
                key={post.id}
                className="flex items-start gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-500/15 text-xs font-bold text-primary-400">
                  #{idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="line-clamp-2 text-sm text-slate-300">
                    {post.content}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Eye className="h-3 w-3" />
                      {formatNumber(post.impressions)}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Heart className="h-3 w-3" />
                      {formatNumber(post.likes)}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <MessageSquare className="h-3 w-3" />
                      {post.comments}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Share2 className="h-3 w-3" />
                      {post.shares}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  {post.platforms.map((p) => (
                    <PlatformIcon key={p} platform={p} size="sm" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Channel followers breakdown */}
      <div className="mt-6 glow-card p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">
          Channel Followers
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {channels
            .filter((c) => c.connected)
            .sort((a, b) => b.followers - a.followers)
            .map((ch) => (
              <div
                key={ch.id}
                className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4"
              >
                <PlatformIcon platform={ch.platform} />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-white">
                    {ch.name}
                  </p>
                  <p className="text-xs text-slate-500">{ch.handle}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-white">
                    {formatNumber(ch.followers)}
                  </p>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
