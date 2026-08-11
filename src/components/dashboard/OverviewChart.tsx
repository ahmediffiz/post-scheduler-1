"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface AnalyticsEntry {
  date: string;
  platform: string;
  impressions: number;
  engagement: number;
  clicks: number;
}

export default function OverviewChart({
  analytics,
}: {
  analytics: AnalyticsEntry[];
}) {
  // Aggregate by date
  const byDate = new Map<string, { impressions: number; engagement: number; clicks: number }>();
  for (const a of analytics) {
    const dateKey = new Date(a.date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const existing = byDate.get(dateKey) || { impressions: 0, engagement: 0, clicks: 0 };
    existing.impressions += a.impressions;
    existing.engagement += a.engagement;
    existing.clicks += a.clicks;
    byDate.set(dateKey, existing);
  }

  const chartData = Array.from(byDate.entries())
    .map(([date, data]) => ({ date, ...data }))
    .reverse()
    .slice(-14);

  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="impressionsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="engagementGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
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
            width={40}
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
            fillOpacity={1}
            fill="url(#impressionsGrad)"
            name="Impressions"
          />
          <Area
            type="monotone"
            dataKey="engagement"
            stroke="#10b981"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#engagementGrad)"
            name="Engagement"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
