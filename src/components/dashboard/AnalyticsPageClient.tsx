"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Send, Clock, AlertTriangle, FileText as FileTextIcon, Users,
  Download, Target, Brain, Plus, Trash2, Loader2,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";
import OverviewChart from "./OverviewChart";
import { useTimeZone } from "./TimezoneProvider";
import { formatInTz } from "@/lib/timezone";

const COLORS = ["#8b5cf6", "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#ec4899"];
const STATUS_COLORS: Record<string, string> = {
  published: "#10b981",
  scheduled: "#3b82f6",
  draft: "#64748b",
  failed: "#ef4444",
};

type Tab = "overview" | "posts" | "competitors" | "sentiment" | "reports";

interface Competitor { id: number; platform: string; handle: string; name: string; followers: number; avgLikes: number; avgComments: number; postFrequency: string | null; notes: string | null; }
interface Report { id: number; name: string; type: string; dateFrom: string; dateTo: string; createdAt: string; }
interface DayActivity { date: string; created: number; published: number; scheduled: number; failed: number; }
interface RecentPost { id: number; content: string; platforms: string[]; status: string; scheduledAt: string | null; publishedAt: string | null; createdAt: string; }
interface Summary {
  totalPosts: number; publishedCount: number; scheduledCount: number;
  draftCount: number; failedCount: number; connectedChannels: number; totalChannels: number;
}
interface PlatformStat { platform: string; total: number; published: number; scheduled: number; failed: number; draft: number; }
interface AnalyticsData {
  summary: Summary;
  platformBreakdown: PlatformStat[];
  postsOverTime: DayActivity[];
  recentPosts: RecentPost[];
}

const statusConfig: Record<string, { label: string; class: string }> = {
  published: { label: "Published", class: "bg-accent-500/15 text-accent-400" },
  scheduled: { label: "Scheduled", class: "bg-blue-500/15 text-blue-400" },
  draft: { label: "Draft", class: "bg-slate-500/15 text-slate-400" },
  failed: { label: "Failed", class: "bg-red-500/15 text-red-400" },
  partially_failed: { label: "Partially failed", class: "bg-amber-500/15 text-amber-400" },
};

export default function AnalyticsPageClient() {
  const { timeZone } = useTimeZone();
  const [tab, setTab] = useState<Tab>("overview");
  const [range, setRange] = useState<"7d" | "14d" | "30d" | "90d" | "custom">("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  // Competitors
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [compHandle, setCompHandle] = useState("");
  const [compPlatform, setCompPlatform] = useState("twitter");
  const [compName, setCompName] = useState("");

  // Reports
  const [reports, setReports] = useState<Report[]>([]);
  const [exporting, setExporting] = useState(false);

  // Sentiment
  const [sentimentLoading, setSentimentLoading] = useState(false);

  const fetchData = useCallback(async () => {
    const params = new URLSearchParams();
    if (range !== "custom") {
      const days = range === "7d" ? 7 : range === "14d" ? 14 : range === "90d" ? 90 : 30;
      params.set("from", new Date(Date.now() - days * 86400000).toISOString());
      params.set("to", new Date().toISOString());
    } else if (customFrom && customTo) {
      params.set("from", customFrom);
      params.set("to", customTo);
    }
    if (platformFilter) params.set("platform", platformFilter);
    const request = fetch(`/api/analytics?${params}`);
    setLoading(true);
    try {
      const res = await request;
      const d = await res.json();
      setData(d);
    } finally {
      setLoading(false);
    }
  }, [range, platformFilter, customFrom, customTo]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchData();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchData]);
  useEffect(() => {
    fetch("/api/competitors").then(r => r.json()).then(setCompetitors).catch(() => {});
    fetch("/api/analytics/export").then(r => r.json()).then(setReports).catch(() => {});
  }, []);

  const summary = data?.summary;
  const recentPosts = data?.recentPosts || [];
  const postsOverTime = data?.postsOverTime || [];
  const platformBreakdown = data?.platformBreakdown || [];

  const statusPie = summary
    ? [
        { name: "Published", value: summary.publishedCount, color: STATUS_COLORS.published },
        { name: "Scheduled", value: summary.scheduledCount, color: STATUS_COLORS.scheduled },
        { name: "Draft", value: summary.draftCount, color: STATUS_COLORS.draft },
        { name: "Failed", value: summary.failedCount, color: STATUS_COLORS.failed },
      ].filter((s) => s.value > 0)
    : [];

  const addCompetitor = async () => {
    if (!compHandle) return;
    const res = await fetch("/api/competitors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: compPlatform, handle: compHandle, name: compName || compHandle }) });
    if (res.ok) { const c = await res.json(); setCompetitors(p => [c, ...p]); setCompHandle(""); setCompName(""); }
  };

  const delCompetitor = async (id: number) => {
    await fetch(`/api/competitors/${id}`, { method: "DELETE" });
    setCompetitors(p => p.filter(c => c.id !== id));
  };

  const exportReport = async (type: "json" | "csv") => {
    setExporting(true);
    const days = range === "7d" ? 7 : range === "14d" ? 14 : range === "90d" ? 90 : 30;
    const from = customFrom || new Date(Date.now() - days * 86400000).toISOString();
    const to = customTo || new Date().toISOString();

    if (type === "csv") {
      const res = await fetch("/api/analytics/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "csv", from, to }) });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "analytics-report.csv"; a.click();
    } else {
      const res = await fetch("/api/analytics/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "json", from, to, name: `Report ${new Date().toLocaleDateString()}` }) });
      if (res.ok) { const r = await res.json(); setReports(p => [{ id: r.id, name: `Report ${new Date().toLocaleDateString()}`, type: "json", dateFrom: from, dateTo: to, createdAt: new Date().toISOString() }, ...p]); }
    }
    setExporting(false);
  };

  const analyzeSentiment = async (postId: number) => {
    setSentimentLoading(true);
    await fetch("/api/analytics/sentiment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId }) });
    setSentimentLoading(false);
  };

  const tabs: { key: Tab; label: string; icon: typeof Send }[] = [
    { key: "overview", label: "Overview", icon: FileTextIcon },
    { key: "posts", label: "Recent Posts", icon: Send },
    { key: "competitors", label: "Competitors", icon: Target },
    { key: "sentiment", label: "Sentiment", icon: Brain },
    { key: "reports", label: "Reports", icon: FileTextIcon },
  ];

  const statCards = summary ? [
    { label: "Total Posts", value: summary.totalPosts.toString(), icon: FileTextIcon, color: "from-purple-500/20 to-pink-500/20" },
    { label: "Published", value: summary.publishedCount.toString(), icon: Send, color: "from-emerald-500/20 to-teal-500/20" },
    { label: "Scheduled", value: summary.scheduledCount.toString(), icon: Clock, color: "from-blue-500/20 to-cyan-500/20" },
    { label: "Failed", value: summary.failedCount.toString(), icon: AlertTriangle, color: "from-red-500/20 to-orange-500/20", warn: summary.failedCount > 0, href: summary.failedCount > 0 ? "/dashboard/queue?status=failed" : undefined },
    { label: "Channels", value: `${summary.connectedChannels}/${summary.totalChannels}`, icon: Users, color: "from-amber-500/20 to-yellow-500/20" },
  ] : [];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">Track your posting activity across all channels.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Date range */}
          <div className="flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
            {(["7d", "14d", "30d", "90d"] as const).map((r) => (
              <button key={r} onClick={() => setRange(r)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${range === r ? "bg-primary-600 text-white shadow" : "text-slate-400 hover:text-white"}`}>
                {r === "7d" ? "7D" : r === "14d" ? "14D" : r === "30d" ? "30D" : "90D"}
              </button>
            ))}
          </div>
          {/* Platform filter */}
          <select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white outline-none [color-scheme:dark]">
            <option value="">All Platforms</option>
            {["twitter", "instagram", "linkedin", "facebook", "tiktok"].map(p => <option key={p} value={p}>{getPlatformConfig(p).label}</option>)}
          </select>
          {/* Export */}
          <button onClick={() => exportReport("csv")} disabled={exporting} className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-slate-400 hover:text-white disabled:opacity-50">
            {exporting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} CSV
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all ${tab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary-400" /></div>
      ) : (
        <>
          {/* Overview Tab */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Stat cards */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {statCards.map(s => {
                  const card = (
                    <div className={`glow-card h-full p-5 ${"href" in s && s.href ? "transition-colors hover:border-red-500/30" : ""}`}>
                      <div className="flex items-center justify-between">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${s.color}`}><s.icon className={`h-5 w-5 ${s.warn ? "text-red-400" : "text-white"}`} /></div>
                      </div>
                      <div className="mt-4"><p className="text-2xl font-bold text-white">{s.value}</p><p className="mt-0.5 text-sm text-slate-500">{s.label}</p>{"href" in s && s.href && <p className="mt-1 text-xs text-red-400">View errors →</p>}</div>
                    </div>
                  );
                  return "href" in s && s.href
                    ? <Link key={s.label} href={s.href}>{card}</Link>
                    : <div key={s.label}>{card}</div>;
                })}
              </div>

              {/* Main chart */}
              <div className="glow-card p-6">
                <h2 className="mb-4 text-lg font-semibold text-white">Posting Activity</h2>
                <OverviewChart postsOverTime={postsOverTime} />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Platform breakdown */}
                <div className="glow-card p-6">
                  <h2 className="mb-4 text-lg font-semibold text-white">Posts by Platform</h2>
                  <div className="h-64">
                    {platformBreakdown.length === 0 ? (
                      <div className="flex h-full items-center justify-center text-sm text-slate-500">No posts in this range.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={platformBreakdown} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                          <XAxis type="number" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                          <YAxis dataKey="platform" type="category" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} width={75} tickFormatter={(v: string) => getPlatformConfig(v).label} />
                          <Tooltip contentStyle={{ backgroundColor: "#1a1333", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px" }} />
                          <Bar dataKey="total" fill="#8b5cf6" radius={[0, 6, 6, 0]} name="Posts" />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* Posts by status */}
                <div className="glow-card p-6">
                  <h2 className="mb-4 text-lg font-semibold text-white">Posts by Status</h2>
                  <div className="h-64">
                    {statusPie.length === 0 ? (
                      <div className="flex h-full items-center justify-center text-sm text-slate-500">No posts in this range.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={statusPie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                            {statusPie.map((s, i) => <Cell key={i} fill={s.color} />)}
                          </Pie>
                          <Tooltip contentStyle={{ backgroundColor: "#1a1333", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px" }} />
                          <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Recent Posts Tab */}
          {tab === "posts" && (
            <div className="glow-card p-6">
              <h2 className="mb-4 text-lg font-semibold text-white">Recent Posts</h2>
              <div className="space-y-3">
                {recentPosts.map((post) => {
                  const sc = statusConfig[post.status] || statusConfig.draft;
                  const dateStr = post.publishedAt || post.scheduledAt || post.createdAt;
                  return (
                    <div key={post.id} className="flex items-start gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4">
                      <div className="flex-1 min-w-0">
                        <p className="line-clamp-2 text-sm text-slate-300">{post.content}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${sc.class}`}>{sc.label}</span>
                          <span className="text-[11px] text-slate-500">{formatInTz(dateStr, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        {post.platforms.map((p) => <PlatformIcon key={p} platform={p} size="sm" />)}
                      </div>
                    </div>
                  );
                })}
                {recentPosts.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No posts in this range.</p>}
              </div>
            </div>
          )}

          {/* Competitors Tab */}
          {tab === "competitors" && (
            <div className="space-y-4">
              <div className="glow-card p-6">
                <h3 className="mb-4 text-sm font-semibold text-white">Add Competitor</h3>
                <div className="flex flex-wrap gap-3">
                  <select value={compPlatform} onChange={(e) => setCompPlatform(e.target.value)} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none [color-scheme:dark]">
                    {["twitter", "instagram", "linkedin", "tiktok"].map(p => <option key={p} value={p}>{getPlatformConfig(p).label}</option>)}
                  </select>
                  <input value={compHandle} onChange={(e) => setCompHandle(e.target.value)} placeholder="@handle" className="flex-1 min-w-[120px] rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
                  <input value={compName} onChange={(e) => setCompName(e.target.value)} placeholder="Display name" className="flex-1 min-w-[120px] rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
                  <button onClick={addCompetitor} className="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-500"><Plus className="h-4 w-4" /></button>
                </div>
              </div>
              {competitors.map(c => (
                <div key={c.id} className="glow-card flex items-center gap-4 p-5">
                  <PlatformIcon platform={c.platform} size="lg" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.handle} · {c.platform}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div><p className="text-sm font-bold text-white">{c.followers.toLocaleString()}</p><p className="text-[10px] text-slate-500">Followers</p></div>
                    <div><p className="text-sm font-bold text-white">{c.avgLikes.toLocaleString()}</p><p className="text-[10px] text-slate-500">Avg Likes</p></div>
                    <div><p className="text-sm font-bold text-white">{c.avgComments.toLocaleString()}</p><p className="text-[10px] text-slate-500">Avg Comments</p></div>
                  </div>
                  <button onClick={() => delCompetitor(c.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {competitors.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No competitors tracked. Add one above.</p>}
            </div>
          )}

          {/* Sentiment Tab */}
          {tab === "sentiment" && (
            <div className="space-y-4">
              <div className="glow-card p-6">
                <h3 className="mb-2 text-lg font-semibold text-white">Sentiment Analysis</h3>
                <p className="mb-4 text-xs text-slate-500">Analyze the sentiment of your published posts using AI. Requires GEMINI_API_KEY.</p>
                <div className="space-y-3">
                  {recentPosts.filter((p) => p.status === "published").slice(0, 5).map((post) => (
                    <div key={post.id} className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4">
                      <div className="flex-1 min-w-0">
                        <p className="line-clamp-1 text-sm text-slate-300">{post.content}</p>
                      </div>
                      <button onClick={() => analyzeSentiment(post.id)} disabled={sentimentLoading} className="shrink-0 rounded-lg border border-primary-500/30 bg-primary-500/10 px-3 py-1.5 text-xs font-medium text-primary-400 hover:bg-primary-500/20 disabled:opacity-50">
                        {sentimentLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Brain className="h-3 w-3" />} Analyze
                      </button>
                    </div>
                  ))}
                  {recentPosts.filter((p) => p.status === "published").length === 0 && (
                    <p className="py-4 text-center text-sm text-slate-500">No published posts yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Reports Tab */}
          {tab === "reports" && (
            <div className="space-y-4">
              <div className="glow-card p-6">
                <h3 className="mb-4 text-lg font-semibold text-white">Export Reports</h3>
                <div className="flex flex-wrap gap-3">
                  <button onClick={() => exportReport("csv")} disabled={exporting} className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[0.06] disabled:opacity-50">
                    <Download className="h-4 w-4" /> Export CSV
                  </button>
                  <button onClick={() => exportReport("json")} disabled={exporting} className="flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-500 disabled:opacity-50">
                    <FileTextIcon className="h-4 w-4" /> Save Report
                  </button>
                </div>
              </div>
              {reports.length > 0 && (
                <div className="glow-card p-6">
                  <h3 className="mb-4 text-sm font-semibold text-white">Saved Reports</h3>
                  <div className="space-y-2">
                    {reports.map(r => (
                      <div key={r.id} className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-3">
                        <FileTextIcon className="h-4 w-4 shrink-0 text-primary-400" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white">{r.name}</p>
                          <p className="text-[10px] text-slate-500">{new Date(r.dateFrom).toLocaleDateString()} — {new Date(r.dateTo).toLocaleDateString()}</p>
                        </div>
                        <span className="text-[10px] text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
