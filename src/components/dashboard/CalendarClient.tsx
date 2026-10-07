"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  FileText,
  AlertTriangle,
  Plus,
} from "lucide-react";
import PlatformIcon from "./PlatformIcon";
import PlatformStatusList from "./PlatformStatusList";
import { FAILED_POST_STATUSES, type PlatformState } from "@/lib/post-status";
import { useTimeZone } from "./TimezoneProvider";
import { dateKeyInTz, formatInTz, timeOfDayInTz, zonedLocalToUtc } from "@/lib/timezone";

interface Post {
  id: number;
  content: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  platforms: string[];
  createdAt: string;
  platformStates: PlatformState[];
}

const statusIcons: Record<string, typeof Clock> = {
  scheduled: Clock,
  published: CheckCircle2,
  draft: FileText,
  failed: AlertTriangle,
  partially_failed: AlertTriangle,
};

const statusLabels: Record<string, string> = {
  partially_failed: "Partially failed",
};

const statusColors: Record<string, string> = {
  published: "border-l-accent-400 bg-accent-500/5",
  scheduled: "border-l-blue-400 bg-blue-500/5",
  draft: "border-l-slate-500 bg-slate-500/5",
  failed: "border-l-red-400 bg-red-500/5",
  partially_failed: "border-l-amber-400 bg-amber-500/5",
};

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOfWeek(d: Date): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() - copy.getDay());
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default function CalendarClient({ posts: initialPosts }: { posts: Post[] }) {
  const router = useRouter();
  const { timeZone } = useTimeZone();
  const [posts, setPosts] = useState(initialPosts);
  // Re-seed after router.refresh() (e.g. a per-platform Retry) so updated
  // statuses show — useState ignores later prop changes on its own.
  const [prevInitial, setPrevInitial] = useState(initialPosts);
  if (initialPosts !== prevInitial) {
    setPrevInitial(initialPosts);
    setPosts(initialPosts);
  }
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [dragOverDay, setDragOverDay] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<number | null>(null);
  const [error, setError] = useState("");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Map posts to day keys (YYYY-MM-DD)
  const postsByDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const post of posts) {
      const dateStr = post.scheduledAt || post.publishedAt || post.createdAt;
      if (!dateStr) continue;
      const key = dateKeyInTz(dateStr, timeZone);
      const existing = map.get(key) || [];
      existing.push(post);
      map.set(key, existing);
    }
    return map;
  }, [posts, timeZone]);

  const todayKey = dateKeyInTz(new Date(), timeZone);

  const navigate = (dir: number) => {
    if (viewMode === "month") {
      setCurrentDate(new Date(year, month + dir, 1));
    } else {
      setCurrentDate(new Date(currentDate.getTime() + dir * 7 * 86400000));
    }
    setSelectedDay(null);
  };

  const calendarDays: { day: number; inMonth: boolean; date: Date }[] = [];
  if (viewMode === "month") {
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      calendarDays.push({ day: daysInPrevMonth - i, inMonth: false, date: d });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      calendarDays.push({ day: d, inMonth: true, date: new Date(year, month, d) });
    }
    const remaining = 42 - calendarDays.length;
    for (let i = 1; i <= remaining; i++) {
      calendarDays.push({ day: i, inMonth: false, date: new Date(year, month + 1, i) });
    }
  } else {
    const start = startOfWeek(currentDate);
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getTime() + i * 86400000);
      calendarDays.push({ day: d.getDate(), inMonth: true, date: d });
    }
  }

  const rescheduleTo = useCallback(async (postId: number, newDateKey: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const prevDateStr = post.scheduledAt || post.publishedAt || post.createdAt;
    if (dateKeyInTz(prevDateStr!, timeZone) === newDateKey) return;
    // Keep the same wall-clock time (in the user's timezone) on the new day.
    const next = zonedLocalToUtc(`${newDateKey}T${timeOfDayInTz(prevDateStr!, timeZone)}`, timeZone);
    if (!next) return;

    setRescheduling(postId);
    setError("");
    const prevPosts = posts;
    setPosts((cur) => cur.map((p) => (p.id === postId ? { ...p, scheduledAt: next.toISOString() } : p)));
    try {
      const res = await fetch(`/api/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduledAt: next.toISOString() }),
      });
      if (!res.ok) throw new Error("Failed to reschedule");
    } catch {
      setPosts(prevPosts);
      setError("Couldn't reschedule that post. Try again.");
    } finally {
      setRescheduling(null);
    }
  }, [posts, timeZone]);

  const handleDragStart = (e: React.DragEvent, postId: number) => {
    e.dataTransfer.setData("text/plain", String(postId));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = (e: React.DragEvent, dateKey: string) => {
    e.preventDefault();
    setDragOverDay(null);
    const postId = Number(e.dataTransfer.getData("text/plain"));
    if (postId) rescheduleTo(postId, dateKey);
  };

  const selectedPosts = selectedDay ? postsByDay.get(selectedDay) || [] : [];

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Calendar</h1>
          <p className="mt-1 text-sm text-slate-400">
            Drag a post to reschedule it, or click a day to create one.
          </p>
        </div>
        <div className="flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
          {(["month", "week"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setViewMode(v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                viewMode === v ? "bg-primary-600 text-white shadow" : "text-slate-400 hover:text-white"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2 text-xs text-red-400">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Calendar grid */}
        <div className="glow-card p-6 lg:col-span-2">
          {/* Navigation */}
          <div className="mb-6 flex items-center justify-between">
            <button
              onClick={() => navigate(-1)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.04] hover:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-semibold text-white">
              {viewMode === "month"
                ? monthName
                : `${calendarDays[0].date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${calendarDays[6].date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
            </h2>
            <button
              onClick={() => navigate(1)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.04] hover:text-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Day headers */}
          <div className="mb-2 grid grid-cols-7 gap-1">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                className="py-2 text-center text-xs font-medium text-slate-500"
              >
                {d}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cd, idx) => {
              const dateKey = toDateKey(cd.date);
              const dayPosts = postsByDay.get(dateKey) || [];
              const hasPublished = dayPosts.some((p) => p.status === "published");
              const hasScheduled = dayPosts.some((p) => p.status === "scheduled");
              const hasDraft = dayPosts.some((p) => p.status === "draft");
              const hasFailed = dayPosts.some((p) => p.status === "failed");
              const hasPartial = dayPosts.some((p) => p.status === "partially_failed");
              const isDragOver = dragOverDay === dateKey;

              return (
                <div
                  key={idx}
                  role="button"
                  tabIndex={0}
                  onDragOver={(e) => { e.preventDefault(); setDragOverDay(dateKey); }}
                  onDragLeave={() => setDragOverDay((cur) => (cur === dateKey ? null : cur))}
                  onDrop={(e) => handleDrop(e, dateKey)}
                  onClick={() => {
                    if (!cd.inMonth && viewMode === "month") return;
                    if (dayPosts.length > 0) setSelectedDay(dateKey);
                    else router.push(`/dashboard/compose?date=${dateKey}`);
                  }}
                  className={`relative flex min-h-[72px] cursor-pointer flex-col items-start rounded-lg border p-1.5 text-left transition-all sm:min-h-[80px] sm:p-2 ${
                    !cd.inMonth && viewMode === "month"
                      ? "border-transparent text-slate-700"
                      : isDragOver
                      ? "border-primary-500/60 bg-primary-500/15"
                      : selectedDay === dateKey
                      ? "border-primary-500/40 bg-primary-500/10"
                      : dateKey === todayKey
                      ? "border-primary-500/20 bg-primary-500/5"
                      : "border-white/[0.04] hover:border-white/[0.08] hover:bg-white/[0.02]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`text-xs font-medium ${
                        !cd.inMonth && viewMode === "month"
                          ? "text-slate-700"
                          : dateKey === todayKey
                          ? "text-primary-400"
                          : "text-slate-300"
                      }`}
                    >
                      {cd.day}
                    </span>
                    {(cd.inMonth || viewMode === "week") && dayPosts.length === 0 && (
                      <Plus className="h-3 w-3 text-slate-700 opacity-0 transition-opacity group-hover:opacity-100" />
                    )}
                  </div>

                  {dayPosts.length > 0 && (cd.inMonth || viewMode === "week") && (
                    <div className="mt-1 flex w-full flex-col gap-0.5">
                      {dayPosts.slice(0, viewMode === "week" ? 6 : 2).map((p) => (
                        <div
                          key={p.id}
                          draggable={p.status === "scheduled"}
                          onDragStart={(e) => { e.stopPropagation(); handleDragStart(e, p.id); }}
                          onClick={(e) => { e.stopPropagation(); setSelectedDay(dateKey); }}
                          className={`truncate rounded px-1 py-0.5 text-[9px] leading-tight border-l-2 ${
                            statusColors[p.status] || statusColors.draft
                          } ${p.status === "scheduled" ? "cursor-grab active:cursor-grabbing" : ""} ${
                            rescheduling === p.id ? "opacity-50" : ""
                          }`}
                        >
                          <span className="hidden text-slate-300 sm:inline">
                            {p.content.slice(0, viewMode === "week" ? 40 : 20)}…
                          </span>
                        </div>
                      ))}
                      {dayPosts.length > (viewMode === "week" ? 6 : 2) && (
                        <span className="text-[9px] text-slate-500">
                          +{dayPosts.length - (viewMode === "week" ? 6 : 2)} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Dots for mobile */}
                  {dayPosts.length > 0 && (cd.inMonth || viewMode === "week") && (
                    <div className="mt-auto flex gap-0.5 sm:hidden">
                      {hasPublished && (
                        <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />
                      )}
                      {hasScheduled && (
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                      )}
                      {hasDraft && (
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                      )}
                      {hasPartial && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      )}
                      {hasFailed && (
                        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent-400" />
              <span className="text-[11px] text-slate-500">Published</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-400" />
              <span className="text-[11px] text-slate-500">Scheduled</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              <span className="text-[11px] text-slate-500">Draft</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span className="text-[11px] text-slate-500">Partially failed</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400" />
              <span className="text-[11px] text-slate-500">Failed</span>
            </div>
            <span className="ml-auto text-[11px] text-slate-600">Drag scheduled posts onto a new day to reschedule</span>
          </div>
        </div>

        {/* Sidebar - selected day details */}
        <div className="glow-card p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">
              {selectedDay
                ? new Date(`${selectedDay}T00:00:00`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })
                : "Select a day"}
            </h3>
            {selectedDay && (
              <button
                onClick={() => router.push(`/dashboard/compose?date=${selectedDay}`)}
                className="flex items-center gap-1 rounded-lg border border-primary-500/30 bg-primary-500/10 px-2 py-1 text-[11px] font-medium text-primary-400 hover:bg-primary-500/20"
              >
                <Plus className="h-3 w-3" /> New
              </button>
            )}
          </div>

          {selectedDay && selectedPosts.length === 0 && (
            <p className="mt-4 text-sm text-slate-500">
              No posts scheduled for this day.
            </p>
          )}

          <div className="mt-4 space-y-3">
            {selectedPosts.map((post) => {
              const StatusIcon = statusIcons[post.status] || FileText;
              const dateStr = post.scheduledAt || post.publishedAt || post.createdAt;
              return (
                <div
                  key={post.id}
                  className={`rounded-xl border border-white/[0.04] p-4 ${
                    statusColors[post.status] || ""
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <StatusIcon className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-xs font-medium capitalize text-slate-400">
                      {statusLabels[post.status] ?? post.status}
                    </span>
                    {dateStr && (
                      <span className="ml-auto text-xs text-slate-500">
                        {formatInTz(dateStr, timeZone, {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-300">
                    {post.content}
                  </p>
                  {post.status === "published" || FAILED_POST_STATUSES.includes(post.status) ? (
                    <div className="mt-3">
                      <PlatformStatusList postId={post.id} states={post.platformStates} />
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-1">
                      {post.platforms.map((p) => (
                        <PlatformIcon key={p} platform={p} size="sm" />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
