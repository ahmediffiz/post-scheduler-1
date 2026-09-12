import {
  Search,
  Bell,
  ChevronDown,
  Users,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  Sparkles,
  Send,
  Wand2,
  Hash,
  TrendingUp,
  MousePointerClick,
} from "lucide-react";
import MockSidebar, { type MockNavLabel } from "./MockSidebar";
import PlatformIcon from "@/components/dashboard/PlatformIcon";

type Variant = "overview" | "scheduling" | "ai" | "analytics";

const VARIANT_ACTIVE_ITEM: Record<Variant, MockNavLabel> = {
  overview: "Overview",
  scheduling: "Calendar",
  ai: "AI Assistant",
  analytics: "Analytics",
};

/* ---------------------------------------------------------------- */
/* Shared bits                                                       */
/* ---------------------------------------------------------------- */

function TopBar() {
  return (
    <div className="flex h-10 items-center justify-between border-b border-white/[0.06] bg-surface/80 px-3">
      <div className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 sm:flex">
        <Search className="h-3 w-3 text-slate-500" />
        <span className="text-[10px] text-slate-600">Search...</span>
      </div>
      <div className="flex items-center gap-2 sm:ml-auto">
        <Bell className="h-3.5 w-3.5 text-slate-500" />
        <div className="flex items-center gap-1 rounded-md p-0.5">
          <div className="h-5 w-5 rounded-full bg-gradient-to-br from-primary-500 to-purple-500" />
          <ChevronDown className="h-3 w-3 text-slate-500" />
        </div>
      </div>
    </div>
  );
}

function StatChip({
  icon: Icon,
  label,
  value,
  change,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  change: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
      <div className="flex items-center justify-between">
        <div
          className={`flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br ${color}`}
        >
          <Icon className="h-3 w-3 text-white" />
        </div>
        <span className="flex items-center gap-0.5 text-[9px] font-medium text-accent-400">
          <ArrowUpRight className="h-2.5 w-2.5" />
          {change}
        </span>
      </div>
      <p className="mt-2 text-sm font-bold text-white">{value}</p>
      <p className="text-[9px] text-slate-500">{label}</p>
    </div>
  );
}

/* Fake area-chart, pure SVG so nothing can ever fail to load */
function MiniAreaChart() {
  return (
    <svg viewBox="0 0 300 90" className="h-20 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="mockAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,70 L25,58 L50,62 L75,40 L100,48 L125,30 L150,38 L175,20 L200,28 L225,15 L250,22 L275,8 L300,14 L300,90 L0,90 Z"
        fill="url(#mockAreaFill)"
      />
      <path
        d="M0,70 L25,58 L50,62 L75,40 L100,48 L125,30 L150,38 L175,20 L200,28 L225,15 L250,22 L275,8 L300,14"
        fill="none"
        stroke="#a78bfa"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ---------------------------------------------------------------- */
/* Variant: Overview (used in Hero)                                  */
/* ---------------------------------------------------------------- */

function OverviewContent() {
  const stats = [
    { icon: Users, label: "Connected Channels", value: "4/6", change: "+1 new", color: "from-purple-500/30 to-pink-500/30" },
    { icon: Send, label: "Published Posts", value: "128", change: "+18", color: "from-emerald-500/30 to-teal-500/30" },
    { icon: Clock, label: "Scheduled Posts", value: "12", change: "+4 new", color: "from-blue-500/30 to-cyan-500/30" },
    { icon: AlertTriangle, label: "Failed Posts", value: "0", change: "all clear", color: "from-orange-500/30 to-amber-500/30" },
  ];

  const channels = [
    { p: "twitter", name: "@scheduliz" },
    { p: "instagram", name: "@scheduliz.app" },
    { p: "linkedin", name: "Scheduliz" },
    { p: "tiktok", name: "@scheduliz" },
  ];

  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold text-white sm:text-sm">Dashboard</p>
        <span className="hidden rounded-lg bg-primary-600 px-2.5 py-1 text-[10px] font-semibold text-white sm:inline">
          + New Post
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <StatChip key={s.label} {...s} />
        ))}
      </div>
      <div className="mt-3 grid gap-2 lg:grid-cols-3">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 lg:col-span-2">
          <p className="mb-1 text-[10px] font-medium text-slate-400">
            Posting Activity — last 30 days
          </p>
          <MiniAreaChart />
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
          <p className="mb-2 text-[10px] font-medium text-slate-400">Channels</p>
          <div className="space-y-1.5">
            {channels.map(({ p, name }) => (
              <div key={p} className="flex items-center gap-1.5">
                <PlatformIcon platform={p} size="sm" />
                <span className="truncate text-[9px] text-slate-300">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Variant: Scheduling (visual calendar)                             */
/* ---------------------------------------------------------------- */

function SchedulingContent() {
  const cells = Array.from({ length: 28 }, (_, i) => i + 1);
  const postDays = new Set([3, 7, 8, 12, 15, 19, 22, 26]);
  const weekdays = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold text-white sm:text-sm">Calendar</p>
        <span className="hidden text-[10px] text-slate-500 sm:inline">June 2026</span>
      </div>
      <div className="mb-1 grid grid-cols-7 gap-1">
        {weekdays.map((d, i) => (
          <div key={i} className="text-center text-[8px] font-medium text-slate-500">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day) => {
          const hasPost = postDays.has(day);
          return (
            <div
              key={day}
              className={`flex aspect-square flex-col items-center justify-center rounded-md border text-[9px] ${
                hasPost
                  ? "border-primary-500/40 bg-primary-500/10 text-primary-300"
                  : "border-white/[0.05] bg-white/[0.02] text-slate-600"
              }`}
            >
              <span>{day}</span>
              {hasPost && (
                <span className="mt-0.5 h-1 w-1 rounded-full bg-primary-400" />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <PlatformIcon platform="instagram" size="sm" />
          <span className="flex-1 truncate text-[10px] text-slate-300">
            Summer collection teaser
          </span>
          <span className="text-[9px] text-slate-500">9:00 AM</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <PlatformIcon platform="linkedin" size="sm" />
          <span className="flex-1 truncate text-[10px] text-slate-300">
            Product launch announcement
          </span>
          <span className="text-[9px] text-slate-500">2:30 PM</span>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Variant: AI Assistant                                             */
/* ---------------------------------------------------------------- */

function AiContent() {
  return (
    <div className="flex h-full flex-col p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-primary-500/30 to-purple-500/30">
          <Sparkles className="h-3 w-3 text-primary-300" />
        </div>
        <p className="text-xs font-semibold text-white sm:text-sm">AI Assistant</p>
      </div>
      <div className="flex-1 space-y-2">
        <div className="ml-auto max-w-[80%] rounded-xl rounded-tr-sm bg-primary-600/80 px-3 py-2 text-[10px] text-white">
          Write a launch post for our new app icon set
        </div>
        <div className="mr-auto max-w-[85%] rounded-xl rounded-tl-sm border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-[10px] text-slate-300">
          Here&apos;s a draft with a hook, three variations, and matching hashtags — want me to schedule it?
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["#DesignTips", "#IconPack", "#UIUX"].map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-[9px] text-primary-300"
            >
              <Hash className="h-2 w-2" />
              {tag.replace("#", "")}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5">
        <Wand2 className="h-3 w-3 text-slate-500" />
        <span className="flex-1 text-[10px] text-slate-600">Ask AI to generate a post...</span>
        <Send className="h-3 w-3 text-primary-400" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Variant: Analytics                                                */
/* ---------------------------------------------------------------- */

function AnalyticsContent() {
  const bars = [40, 65, 50, 80, 60, 90, 70];
  const platforms = [
    { p: "twitter", pct: 82 },
    { p: "instagram", pct: 64 },
    { p: "linkedin", pct: 47 },
  ];

  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold text-white sm:text-sm">Analytics</p>
        <span className="hidden items-center gap-1 text-[10px] text-accent-400 sm:flex">
          <TrendingUp className="h-3 w-3" />
          +18.4%
        </span>
      </div>
      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
        <div className="flex h-16 items-end gap-1.5 sm:h-20">
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-sm bg-gradient-to-t from-primary-600/70 to-primary-400/70"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {platforms.map(({ p, pct }) => (
          <div key={p} className="flex items-center gap-2">
            <PlatformIcon platform={p} size="sm" />
            <div className="h-1.5 flex-1 rounded-full bg-white/[0.04]">
              <div
                className="h-1.5 rounded-full bg-accent-500/70"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="w-7 text-right text-[9px] text-slate-500">{pct}%</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
        <MousePointerClick className="h-3 w-3 text-slate-500" />
        <span className="text-[9px] text-slate-500">
          Best time to post: <span className="text-slate-300">Weekdays, 9–11 AM</span>
        </span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Exported wrapper                                                  */
/* ---------------------------------------------------------------- */

export default function DashboardPreview({
  variant,
  label = "app.scheduliz.com/dashboard",
}: {
  variant: Variant;
  label?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-surface-light shadow-2xl shadow-black/40">
      {/* Fake browser chrome */}
      <div className="flex h-8 items-center gap-1.5 border-b border-white/[0.06] bg-surface px-3">
        <span className="h-2 w-2 rounded-full bg-red-500/70" />
        <span className="h-2 w-2 rounded-full bg-amber-500/70" />
        <span className="h-2 w-2 rounded-full bg-emerald-500/70" />
        <span className="mx-auto rounded-md bg-white/[0.04] px-3 py-0.5 text-[9px] text-slate-500">
          {label}
        </span>
      </div>

      <div className="flex h-[280px] sm:h-[320px]">
        <MockSidebar activeItem={VARIANT_ACTIVE_ITEM[variant]} />
        <div className="flex flex-1 flex-col overflow-hidden">
          <TopBar />
          <div className="flex-1 overflow-hidden">
            {variant === "overview" && <OverviewContent />}
            {variant === "scheduling" && <SchedulingContent />}
            {variant === "ai" && <AiContent />}
            {variant === "analytics" && <AnalyticsContent />}
          </div>
        </div>
      </div>
    </div>
  );
}
