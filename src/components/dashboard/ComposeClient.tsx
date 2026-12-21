"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  Send,
  Clock,
  Save,
  Sparkles,
  Image as ImageIcon,
  Hash,
  AtSign,
  Smile,
  X,
  Check,
  Minus,
  Upload,
  Loader2,
  Zap,
  Trash2,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";
import { PLATFORM_LIMITS, getStrictestCharLimit } from "@/lib/platforms";
import { PLATFORM_IMAGE_LIMIT_MB, getMediaBlockers, getMediaWarnings, maxSizeForMime } from "@/lib/media-limits";
import { useTimeZone } from "./TimezoneProvider";
import { zonedLocalToUtc, formatInTz } from "@/lib/timezone";
import { compressImage } from "@/lib/compress-image";
import { SOCIAL_ICON_MAP } from "@/components/icons/SocialIcons";

interface Channel {
  id: number;
  platform: string;
  connected: boolean;
}

interface HashtagGroup {
  id: number;
  name: string;
  hashtags: string[];
}

interface PinterestBoard {
  id: string;
  name: string;
}

interface UploadedMedia {
  id: number;
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
}

export default function ComposeClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { timeZone } = useTimeZone();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [connectedPlatforms, setConnectedPlatforms] = useState<string[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [platformStatus, setPlatformStatus] = useState<Record<string, boolean>>({});
  const [scheduledAt, setScheduledAt] = useState(() => {
    const dateParam = searchParams.get("date");
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return `${dateParam}T09:00`;
    }
    return "";
  });
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showSuccess, setShowSuccess] = useState("");
  const [media, setMedia] = useState<UploadedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [publishResults, setPublishResults] = useState<Record<string, { success: boolean; error?: string }> | null>(null);
  const [hashtagGroups, setHashtagGroups] = useState<HashtagGroup[]>([]);
  const [showHashtags, setShowHashtags] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupTags, setNewGroupTags] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [pinterestBoards, setPinterestBoards] = useState<PinterestBoard[] | null>(null);
  const [pinterestBoardsError, setPinterestBoardsError] = useState<string | null>(null);
  const [pinterestBoardId, setPinterestBoardId] = useState("");
  const pinterestSelected = selectedPlatforms.includes("pinterest");

  // Fetch hashtag groups on mount
  useEffect(() => {
    fetch("/api/hashtags").then(r => r.json()).then(setHashtagGroups).catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setAiConfigured(!!d.configured))
      .catch(() => setAiConfigured(true));
  }, []);

  // Which platforms have server-side env vars configured — drives the
  // "Coming soon" badge below (connected + configured = selectable).
  useEffect(() => {
    fetch("/api/integrations/status").then(r => r.json()).then(setPlatformStatus).catch(() => {});
  }, []);

  // Fetch the current user's actually connected channels — this list, not a
  // hardcoded platform array, drives what "Publish to" shows.
  useEffect(() => {
    fetch("/api/channels")
      .then((r) => r.json())
      .then((data: Channel[]) => {
        const platforms = Array.from(
          new Set(data.filter((c) => c.connected).map((c) => c.platform))
        );
        setConnectedPlatforms(platforms);
        setSelectedPlatforms(platforms);
      })
      .catch(() => {})
      .finally(() => setLoadingChannels(false));
  }, []);

  // Pinterest pins must go on a board — load the account's boards the first
  // time Pinterest is targeted and preselect the first one.
  useEffect(() => {
    if (!pinterestSelected || pinterestBoards !== null) return;
    let cancelled = false;
    fetch("/api/pinterest/boards")
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || `Couldn't load boards (${r.status})`);
        return data.boards as PinterestBoard[];
      })
      .then((boards) => {
        if (cancelled) return;
        setPinterestBoards(boards);
        setPinterestBoardsError(null);
        setPinterestBoardId((prev) => prev || boards[0]?.id || "");
      })
      .catch((err) => {
        if (cancelled) return;
        setPinterestBoards([]);
        setPinterestBoardsError(err instanceof Error ? err.message : "Couldn't load boards");
      });
    return () => { cancelled = true; };
  }, [pinterestSelected, pinterestBoards]);

  const retryPinterestBoards = () => {
    setPinterestBoardsError(null);
    setPinterestBoards(null);
  };

  // Only sent when Pinterest is a target, so other platforms never see it.
  const platformOptions = pinterestSelected && pinterestBoardId ? { pinterest: { boardId: pinterestBoardId } } : {};
  const needsPinterestBoard = pinterestSelected && !pinterestBoardId;

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim() || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, platform: selectedPlatforms[0] || "twitter" }),
      });
      const data = await res.json();
      if (data.content) setAiResult(data.content);
      else if (data.error) setAiResult(`⚠️ ${data.error}`);
    } catch { setAiResult("⚠️ Failed to generate content"); }
    finally { setAiLoading(false); }
  };

  const handleAiEnhance = async (action: string) => {
    if (!content.trim() || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, action }),
      });
      const data = await res.json();
      if (data.content) setAiResult(data.content);
      else if (data.error) setAiResult(`⚠️ ${data.error}`);
    } catch { setAiResult("⚠️ Failed to enhance content"); }
    finally { setAiLoading(false); }
  };

  const handleAiHashtags = async () => {
    if (!content.trim() || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/hashtags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (data.hashtags?.length) {
        const tags = data.hashtags.map((t: string) => `#${t}`).join(" ");
        setContent((prev) => prev + (prev ? "\n\n" : "") + tags);
      } else if (data.error) setAiResult(`⚠️ ${data.error}`);
    } catch { setAiResult("⚠️ Failed to suggest hashtags"); }
    finally { setAiLoading(false); }
  };

  const handleAiVariants = async () => {
    if (!content.trim() || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/variants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, platforms: selectedPlatforms }),
      });
      const data = await res.json();
      if (data.variants) {
        const formatted = Object.entries(data.variants)
          .map(([p, text]) => `📱 ${(p as string).toUpperCase()}:\n${text}`)
          .join("\n\n");
        setAiResult(formatted);
      } else if (data.error) setAiResult(`⚠️ ${data.error}`);
    } catch { setAiResult("⚠️ Failed to generate variants"); }
    finally { setAiLoading(false); }
  };

  const handleAiBestTimes = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/best-times", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: selectedPlatforms[0] || "twitter" }),
      });
      const data = await res.json();
      if (data.times?.length) {
        const formatted = data.times
          .map((t: { day: string; time: string; reason: string }) => `📅 ${t.day} ${t.time} — ${t.reason}`)
          .join("\n");
        setAiResult(`Best posting times:\n\n${formatted}`);
      } else if (data.error) setAiResult(`⚠️ ${data.error}`);
    } catch { setAiResult("⚠️ Failed to fetch best times"); }
    finally { setAiLoading(false); }
  };

  const togglePlatform = (p: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  const selectedCount = connectedPlatforms.filter((p) =>
    selectedPlatforms.includes(p)
  ).length;
  const allSelected =
    connectedPlatforms.length > 0 && selectedCount === connectedPlatforms.length;
  const someSelected = selectedCount > 0 && !allSelected;

  const toggleAllPlatforms = () => {
    setSelectedPlatforms(allSelected ? [] : connectedPlatforms);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setUploadError(null);
    const errors: string[] = [];
    try {
      for (const original of Array.from(files)) {
        let file = original;
        try {
          if (original.size > maxSizeForMime(original.type)) {
            throw new Error(original.type.startsWith("video/") ? "Video too large. Max 50MB." : "Image too large. Max 20MB.");
          }
          if (original.type.startsWith("image/")) file = await compressImage(original);

          // 1. Get a signed Supabase Storage URL (tiny JSON request).
          const signRes = await fetch("/api/media/sign", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mimeType: file.type, sizeBytes: file.size }),
          });
          const sign = await signRes.json().catch(() => ({}));
          if (!signRes.ok) throw new Error(sign.error || `Upload failed (${signRes.status})`);

          // 2. Upload the file straight to Supabase — bypasses Vercel's body limit.
          const putRes = await fetch(sign.signedUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type },
            body: file,
          });
          if (!putRes.ok) throw new Error(`Storage upload failed (${putRes.status})`);

          // 3. Record it.
          const recRes = await fetch("/api/media/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: sign.path,
              fileName: file.name,
              mimeType: file.type,
              sizeBytes: file.size,
            }),
          });
          const data = await recRes.json().catch(() => ({}));
          if (!recRes.ok) throw new Error(data.error || `Upload failed (${recRes.status})`);
          setMedia((prev) => [...prev, data]);
        } catch (err) {
          const msg = err instanceof TypeError ? "Network error during upload" : err instanceof Error ? err.message : "Upload failed";
          errors.push(`${original.name}: ${msg}`);
        }
      }
    } finally {
      if (errors.length > 0) setUploadError(errors.join("\n"));
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeMedia = (id: number) => {
    setMedia((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSave = async (status: "draft" | "scheduled") => {
    if (!content.trim()) return;
    if (status === "scheduled" && needsPinterestBoard) return;
    if (status === "scheduled" && !confirmMediaWarnings()) return;
    // The picker gives wall-clock time in the user's timezone; convert to a UTC instant.
    let scheduledUtc: string | null = null;
    if (status === "scheduled" && scheduledAt) {
      const utc = zonedLocalToUtc(scheduledAt, timeZone);
      if (!utc) {
        setUploadError("Please pick a valid date and time.");
        return;
      }
      scheduledUtc = utc.toISOString();
    }
    setSaving(true);
    try {
      await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          status,
          scheduledAt: scheduledUtc,
          platforms: selectedPlatforms,
          mediaUrls: media.map((m) => m.url),
          platformOptions,
        }),
      });
      setShowSuccess(status === "draft" ? "Saved as draft!" : "Post scheduled!");
      setTimeout(() => {
        setShowSuccess("");
        router.push("/dashboard");
        router.refresh();
      }, 1500);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handlePublishNow = async () => {
    if (!content.trim() || needsPinterestBoard) return;
    if (!confirmMediaWarnings()) return;
    setPublishing(true);
    setPublishResults(null);
    try {
      // First create the post
      const createRes = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          status: "draft",
          platforms: selectedPlatforms,
          mediaUrls: media.map((m) => m.url),
          platformOptions,
        }),
      });
      const post = await createRes.json();

      // Then publish it
      const pubRes = await fetch(`/api/posts/${post.id}/publish`, {
        method: "POST",
      });
      const pubData = await pubRes.json();
      setPublishResults(pubData.results);

      // Only leave the page when every platform succeeded — on a partial or
      // full failure the per-platform results stay on screen (and are saved
      // on the post, retryable from the Queue).
      if (pubData.status === "published") {
        setShowSuccess("Published successfully!");
        setTimeout(() => {
          setShowSuccess("");
          router.push("/dashboard");
          router.refresh();
        }, 2000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setPublishing(false);
    }
  };

  // Blockers are certain to fail (YouTube with no video attached, say), so
  // they disable publishing rather than asking for confirmation. Warnings stay
  // advisory — the platform *might* still accept them.
  const mediaBlockers = getMediaBlockers(media, selectedPlatforms);
  const mediaWarnings = getMediaWarnings(media, selectedPlatforms).filter(
    (w) => !mediaBlockers.includes(w)
  );
  const confirmMediaWarnings = () =>
    mediaWarnings.length === 0 ||
    window.confirm(`Some media may be rejected:\n\n• ${mediaWarnings.join("\n• ")}\n\nContinue anyway?`);

  const charCount = content.length;
  const strictLimit = getStrictestCharLimit(selectedPlatforms);

  return (
    <div>
      {/* Success toast */}
      {showSuccess && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" />
          {showSuccess}
        </div>
      )}

      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Compose Post</h1>
          <p className="mt-1 text-sm text-slate-400">
            Create and schedule your social media content.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main editor */}
        <div className="lg:col-span-2 space-y-6">
          {/* Content editor */}
          <div className="glow-card p-6">
            <label className="mb-3 block text-sm font-medium text-slate-300">
              Content
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's on your mind? Write your post here..."
              rows={8}
              className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20"
            />

            {/* Media preview */}
            {media.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {media.map((m) => (
                  <div key={m.id} className="group relative">
                    {m.mimeType.startsWith("image/") ? (
                      <img
                        src={m.url}
                        alt={m.fileName}
                        className="h-20 w-20 rounded-lg border border-white/[0.08] object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-xs text-slate-400">
                        🎬 Video
                      </div>
                    )}
                    <button
                      onClick={() => removeMedia(m.id)}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Toolbar */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-300 disabled:opacity-50"
                title="Upload media"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImageIcon className="h-4 w-4" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/mp4"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
              <button className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-300">
                <Hash className="h-4 w-4" />
              </button>
              <button className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-300">
                <AtSign className="h-4 w-4" />
              </button>
              <button className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-300">
                <Smile className="h-4 w-4" />
              </button>

              <div className="ml-auto flex items-center gap-3">
                {selectedPlatforms.map((p) => {
                  const limit = PLATFORM_LIMITS[p]?.maxChars || 5000;
                  const over = charCount > limit;
                  const iconEntry = SOCIAL_ICON_MAP[p];
                  return (
                    <span
                      key={p}
                      className={`flex items-center gap-1 text-[10px] font-medium ${over ? "text-red-400" : "text-slate-600"}`}
                      title={`${PLATFORM_LIMITS[p]?.label || p}: ${charCount}/${limit}`}
                    >
                      {iconEntry && <iconEntry.icon className="h-3 w-3" style={{ color: over ? undefined : iconEntry.color }} />}
                      {charCount}/{limit}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* AI assistant */}
          <div className="glow-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary-500/20 to-purple-500/20">
                <Sparkles className="h-4 w-4 text-primary-400" />
              </div>
              <h3 className="text-sm font-semibold text-white">AI Assistant</h3>
              <span className="rounded-full bg-primary-500/15 px-2 py-0.5 text-[10px] font-medium text-primary-400">
                Gemini
              </span>
              {aiLoading && <Loader2 className="h-3 w-3 animate-spin text-primary-400" />}
            </div>

            {aiConfigured === false && (
              <div className="mb-3 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-400">
                Set GEMINI_API_KEY in your environment to enable AI features.
              </div>
            )}

            {/* AI Generate from prompt */}
            <div className="mb-3 flex gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe what to write about..."
                disabled={aiConfigured === false}
                className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 disabled:opacity-50"
                onKeyDown={(e) => e.key === "Enter" && handleAiGenerate()}
              />
              <button
                onClick={handleAiGenerate}
                disabled={aiLoading || !aiPrompt.trim() || aiConfigured === false}
                className="rounded-lg bg-primary-600 px-3 py-2 text-xs font-medium text-white hover:bg-primary-500 disabled:opacity-40"
              >
                Generate
              </button>
            </div>

            {/* Quick AI actions */}
            <div className="grid gap-2 sm:grid-cols-2">
              {([
                { label: "Add a catchy hook", action: "hook" as const },
                { label: "Make more engaging", action: "engaging" as const },
                { label: "Add call-to-action", action: "cta" as const },
                { label: "Make more concise", action: "shorten" as const },
                { label: "Professional tone", action: "professional" as const },
                { label: "Casual tone", action: "casual" as const },
              ]).map((item) => (
                <button
                  key={item.action}
                  onClick={() => handleAiEnhance(item.action)}
                  disabled={aiLoading || !content.trim() || aiConfigured === false}
                  className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left text-xs text-slate-400 transition-all hover:border-primary-500/20 hover:bg-primary-500/5 hover:text-slate-300 disabled:opacity-40"
                >
                  ✨ {item.label}
                </button>
              ))}
            </div>

            {/* Advanced AI actions */}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
              <button
                onClick={handleAiHashtags}
                disabled={aiLoading || !content.trim() || aiConfigured === false}
                className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-[11px] text-slate-500 hover:border-primary-500/20 hover:text-slate-300 disabled:opacity-40"
              >
                #️⃣ Suggest Hashtags
              </button>
              <button
                onClick={handleAiVariants}
                disabled={aiLoading || !content.trim() || selectedPlatforms.length < 2 || aiConfigured === false}
                className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-[11px] text-slate-500 hover:border-primary-500/20 hover:text-slate-300 disabled:opacity-40"
              >
                🔄 Platform Variants
              </button>
              <button
                onClick={handleAiBestTimes}
                disabled={aiLoading || aiConfigured === false}
                className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-[11px] text-slate-500 hover:border-primary-500/20 hover:text-slate-300 disabled:opacity-40"
              >
                🕐 Best Post Times
              </button>
            </div>

            {/* AI Results display */}
            {aiResult && (
              <div className="mt-3 rounded-lg border border-primary-500/20 bg-primary-500/5 p-3">
                <p className="whitespace-pre-wrap text-xs text-slate-300">{aiResult}</p>
                <button
                  onClick={() => { setContent(aiResult); setAiResult(""); }}
                  className="mt-2 rounded bg-primary-600 px-2 py-1 text-[10px] font-medium text-white hover:bg-primary-500"
                >
                  Use this content
                </button>
              </div>
            )}
          </div>

          {/* Hashtag Manager */}
          <div className="glow-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-primary-400" />
                <h3 className="text-sm font-semibold text-white">Hashtag Groups</h3>
              </div>
              <button
                onClick={() => setShowHashtags(!showHashtags)}
                className="text-xs text-primary-400 hover:text-primary-300"
              >
                {showHashtags ? "Hide" : "Manage"}
              </button>
            </div>

            {/* Quick insert existing groups */}
            {hashtagGroups.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {hashtagGroups.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setContent((prev) => prev + (prev ? "\n" : "") + g.hashtags.map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" "))}
                    className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs text-slate-400 transition-all hover:border-primary-500/20 hover:bg-primary-500/5 hover:text-slate-300"
                    title={g.hashtags.join(" ")}
                  >
                    📎 {g.name} ({g.hashtags.length})
                  </button>
                ))}
              </div>
            )}

            {hashtagGroups.length === 0 && !showHashtags && (
              <p className="text-xs text-slate-500">No saved groups. Click Manage to create one.</p>
            )}

            {/* Create/manage groups */}
            {showHashtags && (
              <div className="border-t border-white/[0.06] pt-4 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Group name"
                    className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40"
                  />
                </div>
                <input
                  type="text"
                  value={newGroupTags}
                  onChange={(e) => setNewGroupTags(e.target.value)}
                  placeholder="#hashtag1 #hashtag2 #hashtag3"
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40"
                />
                <button
                  onClick={async () => {
                    if (!newGroupName.trim() || !newGroupTags.trim()) return;
                    const tags = newGroupTags.split(/[\s,]+/).filter(Boolean).map((t) => t.replace(/^#/, ""));
                    const res = await fetch("/api/hashtags", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name: newGroupName, hashtags: tags }),
                    });
                    if (res.ok) {
                      const group = await res.json();
                      setHashtagGroups((prev) => [group, ...prev]);
                      setNewGroupName("");
                      setNewGroupTags("");
                    }
                  }}
                  className="rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-500"
                >
                  Save Group
                </button>

                {/* Existing groups with delete */}
                {hashtagGroups.map((g) => (
                  <div key={g.id} className="flex items-center gap-2 rounded-lg border border-white/[0.04] bg-white/[0.02] p-2">
                    <span className="flex-1 text-xs text-slate-300">
                      <span className="font-medium">{g.name}:</span>{" "}
                      {g.hashtags.map((t) => `#${t}`).join(" ")}
                    </span>
                    <button
                      onClick={async () => {
                        await fetch(`/api/hashtags/${g.id}`, { method: "DELETE" });
                        setHashtagGroups((prev) => prev.filter((x) => x.id !== g.id));
                      }}
                      className="text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Publish results */}
          {publishResults && (
            <div className="glow-card p-6">
              <h3 className="mb-3 text-sm font-semibold text-white">
                Publish Results
              </h3>
              {Object.values(publishResults).some((r) => !r.success) && (
                <p className="mb-3 text-xs text-slate-400">
                  This post was saved with each platform&apos;s result.{" "}
                  <Link href="/dashboard/queue?status=failed" className="font-medium text-primary-400 hover:text-primary-300">
                    Retry failed platforms from the Queue →
                  </Link>
                </p>
              )}
              <div className="space-y-2">
                {Object.entries(publishResults).map(([platform, result]) => (
                  <div
                    key={platform}
                    className={`flex items-center gap-3 rounded-lg border p-3 ${
                      result.success
                        ? "border-accent-500/20 bg-accent-500/5"
                        : "border-red-500/20 bg-red-500/5"
                    }`}
                  >
                    <PlatformIcon platform={platform} size="sm" />
                    <span className="flex-1 text-sm capitalize text-slate-300">
                      {getPlatformConfig(platform).label}
                    </span>
                    {result.success ? (
                      <span className="flex items-center gap-1 text-xs text-accent-400">
                        <Check className="h-3 w-3" /> Published
                      </span>
                    ) : (
                      <span className="text-xs text-red-400">
                        {result.error}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Preview */}
          {content && (
            <div className="glow-card p-6">
              <h3 className="mb-4 text-sm font-semibold text-white">Preview</h3>
              <div className="space-y-4">
                {selectedPlatforms.map((p) => {
                  const config = getPlatformConfig(p);
                  return (
                    <div
                      key={p}
                      className="rounded-xl border border-white/[0.04] bg-white/[0.02] p-4"
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <PlatformIcon platform={p} size="sm" />
                        <span className="text-xs font-medium capitalize text-slate-400">
                          {config.label}
                        </span>
                        {charCount > (PLATFORM_LIMITS[p]?.maxChars || 5000) && (
                          <span className="ml-auto text-[10px] text-red-400">
                            Exceeds {PLATFORM_LIMITS[p]?.maxChars} char limit
                          </span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-sm text-slate-300">
                        {content.length > (PLATFORM_LIMITS[p]?.maxChars || 5000)
                          ? content.slice(0, PLATFORM_LIMITS[p]?.maxChars || 5000) + "..."
                          : content}
                      </p>
                      {media.length > 0 && (
                        <div className="mt-3 flex gap-2">
                          {media
                            .filter((m) => m.mimeType.startsWith("image/"))
                            .slice(0, 4)
                            .map((m) => (
                              <img
                                key={m.id}
                                src={m.url}
                                alt=""
                                className="h-16 w-16 rounded-lg object-cover border border-white/[0.06]"
                              />
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Platform selection */}
          <div className="glow-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Publish to</h3>
              {!loadingChannels && connectedPlatforms.length > 0 && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={someSelected ? "mixed" : allSelected}
                  onClick={toggleAllPlatforms}
                  className="flex items-center gap-2 text-xs text-slate-400 transition-colors hover:text-slate-200"
                >
                  {allSelected ? "Deselect all" : "Select all"}
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                      allSelected || someSelected
                        ? "border-primary-500 bg-primary-600"
                        : "border-white/[0.15]"
                    }`}
                  >
                    {allSelected && <Check className="h-3 w-3 text-white" />}
                    {someSelected && <Minus className="h-3 w-3 text-white" />}
                  </span>
                </button>
              )}
            </div>
            {loadingChannels ? (
              <div className="flex items-center justify-center py-6 text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : connectedPlatforms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] p-4 text-center">
                <p className="text-xs text-slate-400">
                  No channels connected yet.
                </p>
                <a
                  href="/dashboard/channels"
                  className="mt-2 inline-block text-xs font-medium text-primary-400 hover:text-primary-300"
                >
                  Connect a channel →
                </a>
              </div>
            ) : (
              <div className="space-y-2">
                {connectedPlatforms.map((p) => {
                  const config = getPlatformConfig(p);
                  const selected = selectedPlatforms.includes(p);
                  return (
                    <button
                      key={p}
                      onClick={() => togglePlatform(p)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                        selected
                          ? "border-primary-500/30 bg-primary-500/10"
                          : "border-white/[0.04] hover:border-white/[0.08] hover:bg-white/[0.02]"
                      }`}
                    >
                      <PlatformIcon platform={p} size="sm" />
                      <span className="flex-1 text-sm text-slate-300">
                        {config.label}
                      </span>
                      {platformStatus[p] ? (
                        <span className="mr-1 rounded bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-medium text-blue-400">
                          API
                        </span>
                      ) : (
                        <span className="mr-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-medium text-amber-400">
                          Coming soon
                        </span>
                      )}
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                          selected
                            ? "border-primary-500 bg-primary-600"
                            : "border-white/[0.15]"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3 text-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pinterest board — only relevant when Pinterest is a target */}
          {pinterestSelected && (
            <div className="glow-card p-6">
              <div className="mb-4 flex items-center gap-2">
                <PlatformIcon platform="pinterest" size="sm" />
                <h3 className="text-sm font-semibold text-white">Pinterest board</h3>
              </div>
              {pinterestBoards === null ? (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3 w-3 animate-spin" /> Loading boards…
                </div>
              ) : pinterestBoardsError ? (
                <div role="alert" className="text-xs text-red-400">
                  <p>{pinterestBoardsError}</p>
                  <button onClick={retryPinterestBoards} className="mt-2 font-medium text-primary-400 hover:text-primary-300">
                    Try again
                  </button>
                </div>
              ) : pinterestBoards.length === 0 ? (
                <div role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                  <p>Your Pinterest account has no boards yet. Pins must be saved to a board.</p>
                  <p className="mt-1">
                    Create one on{" "}
                    <a href="https://www.pinterest.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-200">
                      pinterest.com
                    </a>
                    , then{" "}
                    <button onClick={retryPinterestBoards} className="font-medium underline hover:text-amber-200">
                      refresh boards
                    </button>
                    .
                  </p>
                </div>
              ) : (
                <>
                  <select
                    value={pinterestBoardId}
                    onChange={(e) => setPinterestBoardId(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]"
                  >
                    {pinterestBoards.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-slate-500">The pin will be saved to this board.</p>
                </>
              )}
            </div>
          )}

          {/* Media upload */}
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Media</h3>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-white/[0.08] bg-white/[0.02] px-4 py-6 text-sm text-slate-400 transition-all hover:border-primary-500/30 hover:bg-primary-500/5 hover:text-slate-300 disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Upload className="h-5 w-5" />
              )}
              {uploading ? "Uploading..." : "Upload images or video"}
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-600">
              JPG, PNG, GIF, WEBP, MP4 · Images up to 20MB, videos up to 50MB
            </p>
            <p className="mt-1 text-center text-[11px] text-slate-600">
              Large images are auto-resized (max 2000px, ~4MB). Some networks have stricter
              limits{selectedPlatforms.length > 0 ? ": " : "."}
              {selectedPlatforms
                .map((p) => {
                  const l = PLATFORM_LIMITS[p];
                  if (!l) return null;
                  const img = PLATFORM_IMAGE_LIMIT_MB[p];
                  return `${l.label} ${img ? `img ${img}MB` : ""}${img && l.supportsVideo ? ", " : ""}${l.supportsVideo ? `video ${l.maxVideoSizeMB}MB` : ""}`;
                })
                .filter(Boolean)
                .join(" · ")}
            </p>
            {mediaBlockers.length > 0 && (
              <div role="alert" className="mt-2 rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-300">
                <p className="mb-1 font-medium">Fix these before publishing:</p>
                <ul className="list-disc space-y-0.5 pl-4">
                  {mediaBlockers.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
            {mediaWarnings.length > 0 && (
              <div role="alert" className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-300">
                <p className="mb-1 font-medium">Some networks may reject this media:</p>
                <ul className="list-disc space-y-0.5 pl-4">
                  {mediaWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            {uploadError && (
              <p role="alert" className="mt-2 whitespace-pre-line text-xs text-red-400">
                {uploadError}
              </p>
            )}
            {media.length > 0 && (
              <p className="mt-2 text-center text-xs text-slate-400">
                {media.length} file{media.length > 1 ? "s" : ""} attached
              </p>
            )}
          </div>

          {/* Schedule */}
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Schedule</h3>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]"
            />
            <p className="mt-2 text-xs text-slate-500">
              Leave empty to save as draft or publish immediately.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Times are in your timezone: {timeZone.replace(/_/g, " ")}
              {scheduledAt && zonedLocalToUtc(scheduledAt, timeZone) && (
                <> · {formatInTz(zonedLocalToUtc(scheduledAt, timeZone)!, timeZone, { timeZoneName: "short" }).split(" ").pop()}</>
              )}
            </p>
          </div>

          {/* Actions */}
          <div className="space-y-3">
            {needsPinterestBoard && pinterestBoards !== null && (
              <p className="text-center text-xs text-amber-400">
                Pick a Pinterest board (or deselect Pinterest) to schedule or publish.
              </p>
            )}
            <button
              onClick={() => handleSave("draft")}
              disabled={saving || publishing || !content.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-white/[0.08] disabled:opacity-40"
            >
              <Save className="h-4 w-4" />
              Save as Draft
            </button>
            {scheduledAt && (
              <button
                onClick={() => handleSave("scheduled")}
                disabled={saving || publishing || !content.trim() || needsPinterestBoard || mediaBlockers.length > 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm font-semibold text-blue-400 transition-all hover:bg-blue-500/20 disabled:opacity-40"
              >
                <Clock className="h-4 w-4" />
                Schedule Post
              </button>
            )}
            <button
              onClick={handlePublishNow}
              disabled={saving || publishing || !content.trim() || needsPinterestBoard || mediaBlockers.length > 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500 disabled:opacity-40"
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {publishing ? "Publishing..." : "Publish Now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
