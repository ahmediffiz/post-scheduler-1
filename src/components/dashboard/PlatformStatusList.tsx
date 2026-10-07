"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, Clock, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";
import type { PlatformState } from "@/lib/post-status";

const badge: Record<PlatformState["status"], { label: string; cls: string; icon: typeof Clock }> = {
  published: { label: "Published", cls: "bg-accent-500/15 text-accent-400", icon: CheckCircle2 },
  failed: { label: "Failed", cls: "bg-red-500/15 text-red-400", icon: AlertTriangle },
  pending: { label: "Pending", cls: "bg-slate-500/15 text-slate-400", icon: Clock },
};

/**
 * Each of a post's platforms with its own status badge, the platform's
 * error for failures, and a Retry that re-publishes only that platform.
 */
export default function PlatformStatusList({
  postId,
  states,
  compact = false,
}: {
  postId: number;
  states: PlatformState[];
  /** Hide pending/published rows' detail — for tight spaces like the Overview list. */
  compact?: boolean;
}) {
  const router = useRouter();
  const [retrying, setRetrying] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<Record<string, string>>({});

  const retry = async (platform: string) => {
    setRetrying(platform);
    setRetryError((prev) => ({ ...prev, [platform]: "" }));
    try {
      const res = await fetch(`/api/posts/${postId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platforms: [platform] }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) setRetryError((prev) => ({ ...prev, [platform]: data?.error || "Retry failed" }));
    } catch {
      setRetryError((prev) => ({ ...prev, [platform]: "Retry failed — check your connection" }));
    } finally {
      setRetrying(null);
      router.refresh();
    }
  };

  return (
    <div className="space-y-1.5">
      {states.map((s) => {
        const b = badge[s.status];
        const Icon = b.icon;
        const label = getPlatformConfig(s.platform).label;
        return (
          <div
            key={s.platform}
            className={`rounded-lg border px-2.5 py-1.5 ${
              s.status === "failed" ? "border-red-500/20 bg-red-500/5" : "border-white/[0.04] bg-white/[0.02]"
            }`}
          >
            <div className="flex items-center gap-2">
              <PlatformIcon platform={s.platform} size="sm" />
              <span className="text-xs text-slate-300">{label}</span>
              <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${b.cls}`}>
                <Icon className="h-2.5 w-2.5" />
                {b.label}
              </span>
              {s.status === "published" && s.externalUrl && !compact && (
                <a
                  href={s.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-0.5 text-[10px] text-primary-400 hover:text-primary-300"
                >
                  View <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
              {s.status === "failed" && (
                <button
                  onClick={() => retry(s.platform)}
                  disabled={retrying !== null}
                  className="ml-auto flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                  title={`Retry ${label} only`}
                >
                  {retrying === s.platform ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-2.5 w-2.5" />
                  )}
                  Retry
                </button>
              )}
            </div>
            {s.status === "failed" && (
              <p className="mt-1 break-words text-[11px] text-red-400">{s.error || "Publishing failed"}</p>
            )}
            {retryError[s.platform] && (
              <p className="mt-1 text-[11px] text-red-400">{retryError[s.platform]}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
