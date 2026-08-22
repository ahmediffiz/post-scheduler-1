"use client";

import { useState, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  FileText,
  AlertTriangle,
} from "lucide-react";
import PlatformIcon from "./PlatformIcon";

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
}

const statusIcons: Record<string, typeof Clock> = {
  scheduled: Clock,
  published: CheckCircle2,
  draft: FileText,
  failed: AlertTriangle,
};

const statusColors: Record<string, string> = {
  published: "border-l-accent-400 bg-accent-500/5",
  scheduled: "border-l-blue-400 bg-blue-500/5",
  draft: "border-l-slate-500 bg-slate-500/5",
  failed: "border-l-red-400 bg-red-500/5",
};

export default function CalendarClient({ posts }: { posts: Post[] }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Map posts to days
  const postsByDay = useMemo(() => {
    const map = new Map<number, Post[]>();
    for (const post of posts) {
      const dateStr = post.scheduledAt || post.publishedAt || post.createdAt;
      if (!dateStr) continue;
      const d = new Date(dateStr);
      if (d.getMonth() === month && d.getFullYear() === year) {
        const day = d.getDate();
        const existing = map.get(day) || [];
        existing.push(post);
        map.set(day, existing);
      }
    }
    return map;
  }, [posts, month, year]);

  const today = new Date();
  const isToday = (day: number) =>
    day === today.getDate() &&
    month === today.getMonth() &&
    year === today.getFullYear();

  const navigate = (dir: number) => {
    setCurrentDate(new Date(year, month + dir, 1));
    setSelectedDay(null);
  };

  const calendarDays = [];
  // Previous month padding
  for (let i = firstDay - 1; i >= 0; i--) {
    calendarDays.push({ day: daysInPrevMonth - i, inMonth: false });
  }
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push({ day: d, inMonth: true });
  }
  // Next month padding
  const remaining = 42 - calendarDays.length;
  for (let i = 1; i <= remaining; i++) {
    calendarDays.push({ day: i, inMonth: false });
  }

  const selectedPosts = selectedDay ? postsByDay.get(selectedDay) || [] : [];

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Calendar</h1>
          <p className="mt-1 text-sm text-slate-400">
            View and manage your scheduled content.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Calendar grid */}
        <div className="glow-card p-6 lg:col-span-2">
          {/* Month navigation */}
          <div className="mb-6 flex items-center justify-between">
            <button
              onClick={() => navigate(-1)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.04] hover:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-semibold text-white">{monthName}</h2>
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
              const dayPosts = cd.inMonth ? postsByDay.get(cd.day) || [] : [];
              const hasPublished = dayPosts.some((p) => p.status === "published");
              const hasScheduled = dayPosts.some((p) => p.status === "scheduled");
              const hasDraft = dayPosts.some((p) => p.status === "draft");
              const hasFailed = dayPosts.some((p) => p.status === "failed");

              return (
                <button
                  key={idx}
                  onClick={() => cd.inMonth && setSelectedDay(cd.day)}
                  className={`relative flex min-h-[72px] flex-col items-start rounded-lg border p-1.5 text-left transition-all sm:min-h-[80px] sm:p-2 ${
                    !cd.inMonth
                      ? "border-transparent text-slate-700"
                      : selectedDay === cd.day
                      ? "border-primary-500/40 bg-primary-500/10"
                      : isToday(cd.day)
                      ? "border-primary-500/20 bg-primary-500/5"
                      : "border-white/[0.04] hover:border-white/[0.08] hover:bg-white/[0.02]"
                  }`}
                >
                  <span
                    className={`text-xs font-medium ${
                      !cd.inMonth
                        ? "text-slate-700"
                        : isToday(cd.day)
                        ? "text-primary-400"
                        : "text-slate-300"
                    }`}
                  >
                    {cd.day}
                  </span>

                  {dayPosts.length > 0 && cd.inMonth && (
                    <div className="mt-1 flex flex-col gap-0.5 w-full">
                      {dayPosts.slice(0, 2).map((p) => (
                        <div
                          key={p.id}
                          className={`truncate rounded px-1 py-0.5 text-[9px] leading-tight border-l-2 ${
                            statusColors[p.status] || statusColors.draft
                          }`}
                        >
                          <span className="hidden text-slate-300 sm:inline">
                            {p.content.slice(0, 20)}…
                          </span>
                        </div>
                      ))}
                      {dayPosts.length > 2 && (
                        <span className="text-[9px] text-slate-500">
                          +{dayPosts.length - 2} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Dots for mobile */}
                  {dayPosts.length > 0 && cd.inMonth && (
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
                      {hasFailed && (
                        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 flex gap-4 border-t border-white/[0.06] pt-4">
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
              <span className="h-2 w-2 rounded-full bg-red-400" />
              <span className="text-[11px] text-slate-500">Failed</span>
            </div>
          </div>
        </div>

        {/* Sidebar - selected day details */}
        <div className="glow-card p-6">
          <h3 className="text-base font-semibold text-white">
            {selectedDay
              ? `${new Date(year, month, selectedDay).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}`
              : "Select a day"}
          </h3>

          {selectedDay && selectedPosts.length === 0 && (
            <p className="mt-4 text-sm text-slate-500">
              No posts scheduled for this day.
            </p>
          )}

          <div className="mt-4 space-y-3">
            {selectedPosts.map((post) => {
              const StatusIcon = statusIcons[post.status] || FileText;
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
                      {post.status}
                    </span>
                    {post.scheduledAt && (
                      <span className="ml-auto text-xs text-slate-500">
                        {new Date(post.scheduledAt).toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-300">
                    {post.content}
                  </p>
                  <div className="mt-3 flex gap-1">
                    {post.platforms.map((p) => (
                      <PlatformIcon key={p} platform={p} size="sm" />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
