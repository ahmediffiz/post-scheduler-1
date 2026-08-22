"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  GripVertical,
  Trash2,
  Clock,
  FileText,
  Check,
  ChevronUp,
  ChevronDown,
  Calendar,
  Loader2,
  Send,
  AlertTriangle,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";

interface Post {
  id: number;
  content: string;
  status: string;
  scheduledAt: string | null;
  platforms: string[];
  queueOrder: number;
  createdAt: string;
  publishError?: string | null;
}

type PublishResult = { success: boolean; externalId?: string; error?: string };

const statusConfig: Record<string, { label: string; cls: string; icon: typeof Clock }> = {
  scheduled: { label: "Scheduled", cls: "bg-blue-500/15 text-blue-400", icon: Clock },
  draft: { label: "Draft", cls: "bg-slate-500/15 text-slate-400", icon: FileText },
  failed: { label: "Failed", cls: "bg-red-500/15 text-red-400", icon: AlertTriangle },
};

export default function QueueClient({ posts: initial }: { posts: Post[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [publishingId, setPublishingId] = useState<number | null>(null);
  const [publishResults, setPublishResults] = useState<Record<number, Record<string, PublishResult>>>({});

  // `items` seeds from `initial` on mount only (useState ignores later prop
  // changes) — without this, a router.refresh() after publishing re-fetches
  // `initial` on the server but this component keeps showing its stale
  // first-render list, so a just-published post appears stuck in the queue.
  // Adjusting state during render (React's documented pattern for this,
  // rather than an effect) avoids an extra commit-then-effect render pass.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setItems(initial);
  }

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selected.size === items.length) setSelected(new Set());
    else setSelected(new Set(items.map((p) => p.id)));
  };

  const moveItem = async (index: number, dir: -1 | 1) => {
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= items.length) return;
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

  const handleBulkAction = async (action: "delete" | "draft") => {
    if (selected.size === 0) return;
    setBulkLoading(true);
    await fetch("/api/posts/queue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulkAction: action, ids: Array.from(selected) }),
    });
    setItems((prev) =>
      action === "delete"
        ? prev.filter((p) => !selected.has(p.id))
        : prev.map((p) => (selected.has(p.id) ? { ...p, status: "draft", scheduledAt: null } : p))
    );
    setSelected(new Set());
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

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Post Queue</h1>
          <p className="mt-1 text-sm text-slate-400">
            {items.length} posts in queue · Drag to reorder priority
          </p>
        </div>
      </div>

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary-500/20 bg-primary-500/5 px-4 py-3">
          <span className="text-sm font-medium text-primary-400">
            {selected.size} selected
          </span>
          <div className="ml-auto flex gap-2">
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
              className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20"
            >
              {bulkLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              Delete
            </button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="glow-card flex flex-col items-center justify-center py-16 text-center">
          <Calendar className="h-12 w-12 text-slate-600" />
          <h3 className="mt-4 text-lg font-semibold text-white">Queue is empty</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create and schedule posts to see them here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Select all header */}
          <div className="flex items-center gap-3 px-4 py-2">
            <button
              onClick={selectAll}
              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                selected.size === items.length
                  ? "border-primary-500 bg-primary-600"
                  : "border-white/[0.15] hover:border-white/[0.3]"
              }`}
            >
              {selected.size === items.length && <Check className="h-3 w-3 text-white" />}
            </button>
            <span className="text-xs text-slate-500">Select all</span>
          </div>

          {items.map((post, idx) => {
            const sc = statusConfig[post.status] || statusConfig.draft;
            const StatusIcon = sc.icon;
            const freshFailures = publishResults[post.id]
              ? Object.entries(publishResults[post.id]).filter(([, r]) => !r.success)
              : null;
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
                <div className="flex shrink-0 flex-col gap-0.5">
                  <button
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="rounded p-0.5 text-slate-600 hover:text-slate-300 disabled:opacity-20"
                  >
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === items.length - 1}
                    className="rounded p-0.5 text-slate-600 hover:text-slate-300 disabled:opacity-20"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>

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
                      {post.platforms.map((p) => (
                        <PlatformIcon key={p} platform={p} size="sm" />
                      ))}
                    </div>
                    {post.scheduledAt && (
                      <span className="text-[11px] text-slate-600">
                        {new Date(post.scheduledAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <button
                  onClick={() => handlePublishNow(post.id)}
                  disabled={publishingId === post.id}
                  className="shrink-0 rounded-lg border border-primary-500/30 bg-primary-500/10 px-3 py-1.5 text-xs font-medium text-primary-400 transition-all hover:bg-primary-500/20 disabled:opacity-50"
                  title="Publish now"
                >
                  {publishingId === post.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Send className="h-3 w-3" />
                  )}
                </button>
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
