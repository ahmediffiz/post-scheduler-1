"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  MoreHorizontal,
  Power,
  Trash2,
  ExternalLink,
  Check,
  X,
} from "lucide-react";
import PlatformIcon from "./PlatformIcon";
import { PLATFORM_LIMITS } from "@/lib/platforms";

interface Channel {
  id: number;
  platform: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  connected: boolean;
  followers: number;
  /** Connected but missing the ids publishing needs (e.g. no Facebook Page / Instagram account). */
  needsReconnect?: boolean;
  /** Why renewal failed, when the cause was an unrenewable token. */
  reconnectReason?: string | null;
  createdAt: string;
}

const availablePlatforms = Object.entries(PLATFORM_LIMITS).map(([key, cfg]) => ({
  key,
  label: cfg.label,
  hasIntegration: cfg.hasIntegration,
  authType: cfg.authType,
}));

function formatNumber(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return n.toString();
}

export default function ChannelsClient({
  channels: initial,
  successMessage,
  errorMessage,
}: {
  channels: Channel[];
  successMessage?: string;
  errorMessage?: string;
}) {
  const router = useRouter();
  const [channels, setChannels] = useState(initial);
  const [showAdd, setShowAdd] = useState(false);
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [telegramModal, setTelegramModal] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState("");

  const connected = channels.filter((c) => c.connected);
  const disconnected = channels.filter((c) => !c.connected);

  const handleDisconnect = async (id: number) => {
    await fetch(`/api/channels/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connected: false }),
    });
    setChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, connected: false } : c))
    );
    setMenuOpen(null);
  };

  // Disconnecting wipes a channel's tokens, so reconnecting re-runs the
  // platform's connect flow, which updates the existing channel in place.
  const startConnect = (platform: string) => {
    const p = availablePlatforms.find((ap) => ap.key === platform);
    if (!p?.hasIntegration) return;
    setAddError(null);
    if (p.authType === "oauth") {
      // A real full-page navigation: the route 302s to the provider's consent
      // screen, which router.push() cannot follow. assign() with an absolute
      // URL rather than writing location.href, which lints as mutating a
      // value owned outside the component.
      window.location.assign(
        new URL(`/api/integrations/${p.key}/authorize`, window.location.origin)
      );
    } else if (p.authType === "bot_token") {
      setTelegramChatId("");
      setTelegramModal(true);
    } else if (p.authType === "app_password") {
      // Open the Add modal so a connect error has somewhere to show.
      setShowAdd(true);
      handleConnectBluesky();
    }
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/channels/${id}`, { method: "DELETE" });
    setChannels((prev) => prev.filter((c) => c.id !== id));
    setMenuOpen(null);
  };

  const handleConnectBluesky = async () => {
    setAddError(null);
    setConnecting("bluesky");
    try {
      const res = await fetch("/api/integrations/bluesky/connect", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect Bluesky");
      setShowAdd(false);
      router.refresh();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Failed to connect Bluesky");
    } finally {
      setConnecting(null);
    }
  };

  const handleConnectTelegram = async () => {
    if (!telegramChatId.trim()) return;
    setAddError(null);
    setConnecting("telegram");
    try {
      const res = await fetch("/api/integrations/telegram/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: telegramChatId.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect Telegram");
      setTelegramModal(false);
      setTelegramChatId("");
      setShowAdd(false);
      router.refresh();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Failed to connect Telegram");
    } finally {
      setConnecting(null);
    }
  };

  return (
    <div>
      {/* Toast messages */}
      {successMessage && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400">
          <Check className="h-4 w-4" />
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
          ⚠️ {errorMessage}
        </div>
      )}

      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Channels</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your connected social media accounts.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500"
        >
          <Plus className="h-4 w-4" />
          Connect Channel
        </button>
      </div>

      {/* Stats bar */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="glow-card p-4 text-center">
          <p className="text-2xl font-bold text-white">{connected.length}</p>
          <p className="text-xs text-slate-500">Connected</p>
        </div>
        <div className="glow-card p-4 text-center">
          <p className="text-2xl font-bold text-white">{disconnected.length}</p>
          <p className="text-xs text-slate-500">Disconnected</p>
        </div>
        <div className="glow-card p-4 text-center">
          <p className="text-2xl font-bold text-white">
            {formatNumber(channels.reduce((s, c) => s + c.followers, 0))}
          </p>
          <p className="text-xs text-slate-500">Total Followers</p>
        </div>
      </div>

      {/* Connected channels */}
      <div className="mb-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
          Connected ({connected.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {connected.map((ch) => (
            <div
              key={ch.id}
              className="glow-card relative p-5 transition-all hover:border-primary-500/20"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <PlatformIcon platform={ch.platform} size="lg" />
                  <div>
                    <p className="font-semibold text-white">{ch.name}</p>
                    <p className="text-xs text-slate-500">{ch.handle}</p>
                  </div>
                </div>

                <div className="relative">
                  <button
                    onClick={() =>
                      setMenuOpen(menuOpen === ch.id ? null : ch.id)
                    }
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white/[0.04] hover:text-white"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>

                  {menuOpen === ch.id && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setMenuOpen(null)}
                      />
                      <div className="absolute right-0 top-8 z-50 w-44 rounded-xl border border-white/[0.08] bg-surface-card p-1.5 shadow-2xl">
                        <button
                          onClick={() => handleDisconnect(ch.id)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/[0.04] hover:text-white"
                        >
                          <Power className="h-3.5 w-3.5" />
                          Disconnect
                        </button>
                        <button
                          onClick={() => handleDelete(ch.id)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4">
                <div>
                  <p className="text-lg font-bold text-white">
                    {formatNumber(ch.followers)}
                  </p>
                  <p className="text-[10px] text-slate-500">Followers</p>
                </div>
                {ch.needsReconnect ? (
                  <button
                    onClick={() => startConnect(ch.platform)}
                    title={ch.reconnectReason || undefined}
                    className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-500/25"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    Needs reconnection
                  </button>
                ) : (
                  <span className="flex items-center gap-1 rounded-full bg-accent-500/15 px-2.5 py-1 text-[11px] font-medium text-accent-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />
                    Connected
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Disconnected channels */}
      {disconnected.length > 0 && (
        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Disconnected ({disconnected.length})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {disconnected.map((ch) => (
              <div
                key={ch.id}
                className="glow-card relative p-5 opacity-60 transition-all hover:opacity-100"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <PlatformIcon platform={ch.platform} size="lg" />
                    <div>
                      <p className="font-semibold text-white">{ch.name}</p>
                      <p className="text-xs text-slate-500">{ch.handle}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => startConnect(ch.platform)}
                    className="rounded-lg border border-primary-500/30 bg-primary-500/10 px-3 py-1.5 text-xs font-medium text-primary-400 transition-all hover:bg-primary-500/20"
                  >
                    Reconnect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add channel modal */}
      {showAdd && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowAdd(false)}
          />
          <div className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-lg -translate-y-1/2 rounded-2xl border border-white/[0.08] bg-surface-light p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-white">
                Connect a Channel
              </h3>
              <button
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {availablePlatforms.map((p) => {
                const alreadyConnected = channels.some(
                  (c) => c.platform === p.key && c.connected
                );
                const isOAuth = p.hasIntegration && p.authType === "oauth";
                const isBotToken = p.hasIntegration && (p.authType === "bot_token" || p.authType === "app_password");
                const isConnecting = connecting === p.key;
                return (
                  <button
                    key={p.key}
                    onClick={() => {
                      if (alreadyConnected || isConnecting) return;
                      startConnect(p.key);
                    }}
                    disabled={alreadyConnected || isConnecting}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition-all ${
                      alreadyConnected || isConnecting
                        ? "border-white/[0.04] opacity-40 cursor-not-allowed"
                        : "border-white/[0.06] hover:border-primary-500/30 hover:bg-primary-500/5"
                    }`}
                  >
                    <PlatformIcon platform={p.key} />
                    <span className="flex-1 text-sm font-medium text-slate-300">
                      {p.label}
                    </span>
                    {isOAuth && !alreadyConnected && (
                      <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-medium text-blue-400">
                        OAuth
                      </span>
                    )}
                    {isBotToken && !alreadyConnected && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-medium text-amber-400">
                        {isConnecting ? "Connecting…" : "Token"}
                      </span>
                    )}
                    {alreadyConnected && (
                      <Check className="ml-auto h-4 w-4 text-accent-400" />
                    )}
                  </button>
                );
              })}
            </div>
            {addError && (
              <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {addError}
              </div>
            )}
          </div>
        </>
      )}

      {/* Telegram chat ID modal */}
      {telegramModal && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
            onClick={() => setTelegramModal(false)}
          />
          <div className="fixed inset-x-4 top-1/2 z-[60] mx-auto max-w-sm -translate-y-1/2 rounded-2xl border border-white/[0.08] bg-surface-light p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Connect Telegram</h3>
              <button
                onClick={() => setTelegramModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-400">
              Add the bot to the channel or group you want to post to, then enter its chat ID
              (numeric, e.g. <code>-1001234567890</code>) or public username (e.g.{" "}
              <code>@mychannel</code>).
            </p>
            <input
              type="text"
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
              placeholder="@mychannel or -1001234567890"
              className="w-full rounded-lg border border-white/[0.08] bg-black/20 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-primary-500/50 focus:outline-none"
            />
            {addError && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {addError}
              </div>
            )}
            <button
              onClick={handleConnectTelegram}
              disabled={!telegramChatId.trim() || connecting === "telegram"}
              className="mt-4 w-full rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {connecting === "telegram" ? "Connecting…" : "Connect"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
