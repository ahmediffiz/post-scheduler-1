"use client";

import { useMemo, useState } from "react";
import { useTimeZone } from "./TimezoneProvider";
import { formatInTz, zonedLocalToUtc } from "@/lib/timezone";
import { useRouter } from "next/navigation";
import {
  Trash2,
  Clock,
  FileText,
  Check,
  ChevronUp,
  ChevronDown,
  Calendar,
  Loader2,
  Send,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ArrowUpDown,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";
import { PLATFORM_LIMITS } from "@/lib/platforms";

interface Post {
  id: number;
  content: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  platforms: string[];
  queueOrder: number;
  createdAt: string;
  publishError?: string | null;
  publishedIds?: Record<string, string>;
}

type PublishResult = { success: boolean; externalId?: string; error?: string };
type StatusTab = "all" | "scheduled" | "published" | "failed" | "draft";

const statusConfig: Record<string, { label: string; cls: string; icon: typeof Clock }> = {
  scheduled: { label: "Scheduled", cls: "bg-blue-500/15 text-blue-400", icon: Clock },
  published: { label: "Published", cls: "bg-accent-500/15 text-accent-400", icon: CheckCircle2 },
  draft: { label: "Draft", cls: "bg-slate-500/15 text-slate-400", icon: FileText },
  failed: { label: "Failed", cls: "bg-red-500/15 text-red-400", icon: AlertTriangle },
};

const dateFor = (p: Post) => p.publishedAt || p.scheduledAt || p.createdAt;

export default function QueueClient({ posts: initial }: { posts: Post[] }) {
  const router = useRouter();
  const { timeZone } = useTimeZone();
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [publishingId, setPublishingId] = useState<number | null>(null);
  const [publishResults, setPublishResults] = useState<Record<number, Record<string, PublishResult>>>({});
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [platformFilter, setPlatformFilter] = useState("");
  const [sortBy, setSortBy] = useState<"manual" | "date">("manual");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleAt, setRescheduleAt] = useState("");

  // `items` seeds from `initial` on mount only (useState ignores later prop
  // changes) — without this, a router.refresh() after publishing re-fetches
  // `initial` on the server but this component keeps showing its stale
  // first-render list, so a just-published post appears stuck in the queue.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setItems(initial);
  }

  const allPlatforms = useMemo(
    () => Array.from(new Set(items.flatMap((p) => p.platforms))).sort(),
    [items]
  );

  const counts = useMemo(() => ({
    all: items.length,
    scheduled: items.filter((p) => p.status === "scheduled").length,
    published: items.filter((p) => p.status === "published").length,
    failed: items.filter((p) => p.status === "failed").length,
    draft: items.filter((p) => p.status === "draft").length,
  }), [items]);

  const visible = useMemo(() => {
    let list = items;
    if (statusTab !== "all") list = list.filter((p) => p.status === statusTab);
    if (platformFilter) list = list.filter((p) => p.platforms.includes(platformFilter));
    list = [...list];
    if (sortBy === "date") {
      list.sort((a, b) => {
        const diff = new Date(dateFor(a)).getTime() - new Date(dateFor(b)).getTime();
        return sortDir === "asc" ? diff : -diff;
      });
    } else {
      list.sort((a, b) => a.queueOrder - b.queueOrder);
    }
    return list;
  }, [items, statusTab, platformFilter, sortBy, sortDir]);

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selected.size === visible.length) setSelected(new Set());
    else setSelected(new Set(visible.map((p) => p.id)));
  };

  const moveItem = async (id: number, dir: -1 | 1) => {
    const index = items.findIndex((p) => p.id === id);
    const newIndex = index + dir;
    if (index < 0 || newIndex < 0 || newIndex >= items.length) return;
    const newItems = [...items];
    [newItems[index], newItems[newIndex]] = [newItems[newIndex], newItems[index]];
    setItems(newItems);

    await fetch("/api/posts/queue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reorder: newItems.map((p, i) => ({ id: p.id, queueOrder: i })),
      }),
    });
  };

  const handleBulkAction = async (action: "delete" | "draft" | "schedule", scheduledAt?: string) => {
    if (selected.size === 0) return;
    setBulkLoading(true);
    await fetch("/api/posts/queue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulkAction: action, ids: Array.from(selected), scheduledAt }),
    });
    setItems((prev) => {
      if (action === "delete") return prev.filter((p) => !selected.has(p.id));
      if (action === "draft") return prev.map((p) => (selected.has(p.id) ? { ...p, status: "draft", scheduledAt: null } : p));
      if (action === "schedule" && scheduledAt) return prev.map((p) => (selected.has(p.id) ? { ...p, status: "scheduled", scheduledAt, publishError: null } : p));
      return prev;
    });
    setSelected(new Set());
    setShowReschedule(false);
    setRescheduleAt("");
    setBulkLoading(false);
  };

  const handlePublishNow = async (postId: number) => {
    setPublishingId(postId);
    setPublishResults((prev) => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });
    try {
      const res = await fetch(`/api/posts/${postId}/publish`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (data?.results) {
        const anyFailed = Object.values(data.results as Record<string, PublishResult>).some(
          (r) => !r.success
        );
        if (anyFailed) {
          setPublishResults((prev) => ({ ...prev, [postId]: data.results }));
        }
      }
    } finally {
      setPublishingId(null);
      router.refresh();
    }
  };

  const tabs: { key: StatusTab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "scheduled", label: "Scheduled" },
    { key: "published", label: "Published" },
    { key: "failed", label: "Failed" },
    { key: "draft", label: "Draft" },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Post Queue</h1>
          <p className="mt-1 text-sm text-slate-400">
            {items.length} posts total
          </p>
        </div>
      </div>

      {/* Status tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setStatusTab(t.key)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all ${
              statusTab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            {t.label}
            <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px]">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white outline-none [color-scheme:dark]"
        >
          <option value="">All Platforms</option>
          {allPlatforms.map((p) => (
            <option key={p} value={p}>{PLATFORM_LIMITS[p]?.label || p}</option>
          ))}
        </select>
        <button
          onClick={() => setSortBy(sortBy === "manual" ? "date" : "manual")}
          className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-slate-400 hover:text-white"
        >
          <ArrowUpDown className="h-3 w-3" />
          {sortBy === "manual" ? "Manual order" : "Sort by date"}
        </button>
        {sortBy === "date" && (
          <button
            onClick={() => setSortDir(sortDir === "asc" ? "desc" : "asc")}
            className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-slate-400 hover:text-white"
          >
            {sortDir === "asc" ? "Oldest first" : "Newest first"}
          </button>
        )}
      </div>

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary-500/20 bg-primary-500/5 px-4 py-3">
          <span className="text-sm font-medium text-primary-400">
            {selected.size} selected
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {showReschedule ? (
              <>
                <input
                  type="datetime-local"
                  value={rescheduleAt}
                  onChange={(e) => setRescheduleAt(e.target.value)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.05] px-2 py-1.5 text-xs text-white outline-none [color-scheme:dark]"
                />
                <button
                  onClick={() => {
                    const utc = rescheduleAt ? zonedLocalToUtc(rescheduleAt, timeZone) : null;
                    if (utc) handleBulkAction("schedule", utc.toISOString());
                  }}
                  disabled={bulkLoading || !rescheduleAt}
                  className="rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-500 disabled:opacity-50"
                >
                  Apply
                </button>
                <button
                  onClick={() => setShowReschedule(false)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.08]"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setShowReschedule(true)}
                disabled={bulkLoading}
                className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-blue-500/20"
              >
                Reschedule
              </button>
            )}
            <button
              onClick={() => handleBulkAction("draft")}
              disabled={bulkLoading}
              className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08]"
            >
              Move to Draft
            </button>
            <button
              onClick={() => handleBulkAction("delete")}
              disabled={bulkLoading}
              className="flex items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20"
            >
              {bulkLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              Delete
            </button>
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="glow-card flex flex-col items-center justify-center py-16 text-center">
          <Calendar className="h-12 w-12 text-slate-600" />
          <h3 className="mt-4 text-lg font-semibold text-white">Nothing here</h3>
          <p className="mt-1 text-sm text-slate-500">
            {items.length === 0 ? "Create and schedule posts to see them here." : "No posts match this filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Select all header */}
          <div className="flex items-center gap-3 px-4 py-2">
            <button
              onClick={selectAll}
              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                selected.size === visible.length && visible.length > 0
                  ? "border-primary-500 bg-primary-600"
                  : "border-white/[0.15] hover:border-white/[0.3]"
              }`}
            >
              {selected.size === visible.length && visible.length > 0 && <Check className="h-3 w-3 text-white" />}
            </button>
            <span className="text-xs text-slate-500">Select all</span>
          </div>

          {visible.map((post, idx) => {
            const sc = statusConfig[post.status] || statusConfig.draft;
            const StatusIcon = sc.icon;
            const freshFailures = publishResults[post.id]
              ? Object.entries(publishResults[post.id]).filter(([, r]) => !r.success)
              : null;
            const canReorder = sortBy === "manual" && statusTab === "all" && !platformFilter;
            return (
              <div
                key={post.id}
                className="glow-card p-4 transition-all hover:border-white/[0.12]"
              >
              <div className="flex items-center gap-3">
                {/* Select */}
                <button
                  onClick={() => toggleSelect(post.id)}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                    selected.has(post.id)
                      ? "border-primary-500 bg-primary-600"
                      : "border-white/[0.15]"
                  }`}
                >
                  {selected.has(post.id) && <Check className="h-3 w-3 text-white" />}
                </button>

                {/* Reorder */}
                {canReorder && (
                  <div className="flex shrink-0 flex-col gap-0.5">
                    <button
                      onClick={() => moveItem(post.id, -1)}
                      disabled={idx === 0}
                      className="rounded p-0.5 text-slate-600 hover:text-slate-300 disabled:opacity-20"
                    >
                      <ChevronUp className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => moveItem(post.id, 1)}
                      disabled={idx === visible.length - 1}
                      className="rounded p-0.5 text-slate-600 hover:text-slate-300 disabled:opacity-20"
                    >
                      <ChevronDown className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {/* Position number */}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-xs font-bold text-slate-500">
                  {idx + 1}
                </span>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="line-clamp-1 text-sm text-slate-300">{post.content}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${sc.cls}`}>
                      <StatusIcon className="mr-1 inline h-2.5 w-2.5" />
                      {sc.label}
                    </span>
                    <div className="flex gap-1">
                      {post.platforms.map((p) => {
                        const succeeded = post.publishedIds?.[p];
                        const showState = post.status === "published" || post.status === "failed";
                        return (
                          <div key={p} className="relative">
                            <PlatformIcon platform={p} size="sm" />
                            {showState && (
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-surface-card ${
                                  succeeded ? "bg-accent-400" : "bg-red-400"
                                }`}
                                title={succeeded ? `Sent to ${getPlatformConfig(p).label}` : `Failed on ${getPlatformConfig(p).label}`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <span className="text-[11px] text-slate-600">
                      {formatInTz(dateFor(post), timeZone, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                {post.status !== "published" && (
                  <button
                    onClick={() => handlePublishNow(post.id)}
                    disabled={publishingId === post.id}
                    className={`shrink-0 flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all disabled:opacity-50 ${
                      post.status === "failed"
                        ? "border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                        : "border-primary-500/30 bg-primary-500/10 text-primary-400 hover:bg-primary-500/20"
                    }`}
                    title={post.status === "failed" ? "Retry publishing" : "Publish now"}
                  >
                    {publishingId === post.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : post.status === "failed" ? (
                      <RefreshCw className="h-3 w-3" />
                    ) : (
                      <Send className="h-3 w-3" />
                    )}
                    {post.status === "failed" ? "Retry" : "Publish"}
                  </button>
                )}
              </div>

              {/* Per-platform failure details — from the publish attempt
                  just made, or persisted from the last cron/manual attempt
                  if this post is sitting in "failed" status. */}
              {freshFailures && freshFailures.length > 0 ? (
                <div className="mt-3 space-y-1 rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                  {freshFailures.map(([platform, r]) => (
                    <p key={platform} className="text-[11px] text-red-400">
                      <span className="font-medium capitalize">
                        {getPlatformConfig(platform).label}:
                      </span>{" "}
                      {r.error || "Failed"}
                    </p>
                  ))}
                </div>
              ) : (
                !publishResults[post.id] &&
                post.status === "failed" &&
                post.publishError && (
                  <div className="mt-3 rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                    <p className="text-[11px] text-red-400">{post.publishError}</p>
                  </div>
                )
              )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
