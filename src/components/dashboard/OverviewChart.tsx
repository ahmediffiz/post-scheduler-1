"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface DayActivity {
  date: string;
  created: number;
  published: number;
  scheduled: number;
  failed: number;
}

export default function OverviewChart({
  postsOverTime,
}: {
  postsOverTime: DayActivity[];
}) {
  const chartData = postsOverTime.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
  }));

  const isEmpty = postsOverTime.every((d) => d.created + d.published + d.scheduled + d.failed === 0);

  if (isEmpty) {
    return (
      <div className="flex h-72 flex-col items-center justify-center text-center">
        <p className="text-sm text-slate-500">No posting activity yet.</p>
        <p className="mt-1 text-xs text-slate-600">Create a post to start seeing your activity here.</p>
      </div>
    );
  }

  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="publishedGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="failedGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
          <XAxis
            dataKey="label"
            tick={{ fill: "#64748b", fontSize: 11 }}
            axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#64748b", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={32}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1a1333",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "12px",
              boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
            }}
            labelStyle={{ color: "#fff", fontWeight: 600, marginBottom: 4 }}
            itemStyle={{ fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
          <Area
            type="monotone"
            dataKey="created"
            stroke="#8b5cf6"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#createdGrad)"
            name="Created"
          />
          <Area
            type="monotone"
            dataKey="published"
            stroke="#10b981"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#publishedGrad)"
            name="Published"
          />
          <Area
            type="monotone"
            dataKey="failed"
            stroke="#ef4444"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#failedGrad)"
            name="Failed"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
