"use client";

import { useState, useEffect } from "react";
import {
  Key, Webhook, Code2, Plus, Trash2, Check, Copy, Eye, EyeOff,
  Loader2, ExternalLink, AlertCircle, BookOpen, Zap,
} from "lucide-react";

type Tab = "keys" | "webhooks" | "docs" | "integrations";

interface ApiKey { id: number; name: string; keyPrefix: string; scopes: string[]; lastUsedAt: string | null; revoked: boolean; createdAt: string; }
interface WebhookItem { id: number; url: string; events: string[]; enabled: boolean; secret: string; failCount: number; lastTriggeredAt: string | null; createdAt: string; }

const EVENTS = ["post.created", "post.updated", "post.published", "post.deleted", "post.failed", "channel.connected", "channel.disconnected"];

export default function DeveloperClient() {
  const [tab, setTab] = useState<Tab>("keys");
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [hooks, setHooks] = useState<WebhookItem[]>([]);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Forms
  const [keyName, setKeyName] = useState("");
  const [newKey, setNewKey] = useState(""); // Shown once after creation
  const [hookUrl, setHookUrl] = useState("");
  const [hookEvents, setHookEvents] = useState<string[]>(["post.published"]);
  const [newSecret, setNewSecret] = useState("");
  const [copied, setCopied] = useState(false);

  const flash = (msg: string) => { setSuccess(msg); setTimeout(() => setSuccess(""), 3000); };
  const flashError = (msg: string) => { setError(msg); setTimeout(() => setError(""), 4000); };

  useEffect(() => {
    Promise.all([
      fetch("/api/developer/keys").then(r => { if (!r.ok) throw new Error(); return r.json(); }),
      fetch("/api/developer/webhooks").then(r => { if (!r.ok) throw new Error(); return r.json(); }),
    ])
      .then(([k, h]) => { setKeys(k); setHooks(h); })
      .catch(() => flashError("Failed to load developer settings. Please refresh."))
      .finally(() => setInitialLoading(false));
  }, []);

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const createKey = async () => {
    if (!keyName) return;
    setLoading(true);
    try {
      const res = await fetch("/api/developer/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: keyName }) });
      const data = await res.json();
      if (!res.ok) { flashError(data.error || "Failed to create API key."); return; }
      setNewKey(data.key);
      setKeys(p => [{ id: data.id, name: data.name, keyPrefix: data.keyPrefix, scopes: data.scopes, lastUsedAt: null, revoked: false, createdAt: new Date().toISOString() }, ...p]);
      setKeyName("");
      flash("API key created! Copy it now — it won't be shown again.");
    } catch {
      flashError("Failed to create API key. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const revokeKey = async (id: number) => {
    const prev = keys;
    setKeys(p => p.map(k => k.id === id ? { ...k, revoked: true } : k));
    const res = await fetch(`/api/developer/keys/${id}`, { method: "DELETE" });
    if (!res.ok) { setKeys(prev); flashError("Failed to revoke API key."); return; }
    flash("API key revoked.");
  };

  const createHook = async () => {
    if (!hookUrl) return;
    setLoading(true);
    try {
      const res = await fetch("/api/developer/webhooks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: hookUrl, events: hookEvents }) });
      const data = await res.json();
      if (!res.ok) { flashError(data.error || "Failed to create webhook."); return; }
      setNewSecret(data.secret);
      setHooks(p => [{ ...data, lastTriggeredAt: null }, ...p]);
      setHookUrl("");
      setHookEvents(["post.published"]);
      flash("Webhook created! Copy the signing secret.");
    } catch {
      flashError("Failed to create webhook. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const toggleHook = async (id: number, enabled: boolean) => {
    const prev = hooks;
    setHooks(p => p.map(h => h.id === id ? { ...h, enabled: !enabled } : h));
    const res = await fetch(`/api/developer/webhooks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !enabled }) });
    if (!res.ok) { setHooks(prev); flashError("Failed to update webhook."); }
  };

  const deleteHook = async (id: number) => {
    const prev = hooks;
    setHooks(p => p.filter(h => h.id !== id));
    const res = await fetch(`/api/developer/webhooks/${id}`, { method: "DELETE" });
    if (!res.ok) { setHooks(prev); flashError("Failed to delete webhook."); }
  };

  const toggleEvent = (event: string) => {
    setHookEvents(p => p.includes(event) ? p.filter(e => e !== event) : [...p, event]);
  };

  const tabs: { key: Tab; label: string; icon: typeof Key }[] = [
    { key: "keys", label: "API Keys", icon: Key },
    { key: "webhooks", label: "Webhooks", icon: Webhook },
    { key: "docs", label: "API Docs", icon: BookOpen },
    { key: "integrations", label: "Integrations", icon: Zap },
  ];

  return (
    <div>
      {success && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" /> {success}
        </div>
      )}
      {error && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400 shadow-lg backdrop-blur-xl">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Developer</h1>
        <p className="mt-1 text-sm text-slate-400">API keys, webhooks, documentation & integrations.</p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all ${tab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* API Keys */}
      {tab === "keys" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Create API Key</h3>
            <div className="flex gap-3">
              <input value={keyName} onChange={e => setKeyName(e.target.value)} placeholder="Key name (e.g. Production)" className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
              <button onClick={createKey} disabled={loading || !keyName} className="flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-500 disabled:opacity-40">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Generate
              </button>
            </div>
          </div>

          {/* Show new key once */}
          {newKey && (
            <div className="glow-card border-accent-500/30 p-6">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="h-4 w-4 text-amber-400" />
                <p className="text-sm font-semibold text-amber-400">Copy your API key now — it won&apos;t be shown again!</p>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-black/30 px-4 py-3">
                <code className="flex-1 text-xs text-accent-400 break-all font-mono">{newKey}</code>
                <button onClick={() => { copyText(newKey); setNewKey(""); }} className="shrink-0 rounded-lg bg-accent-500/20 px-3 py-1.5 text-xs font-medium text-accent-400 hover:bg-accent-500/30">
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} Copy
                </button>
              </div>
            </div>
          )}

          {initialLoading && <div className="flex items-center gap-2 py-8 justify-center text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading...</div>}
          {!initialLoading && keys.map(k => (
            <div key={k.id} className={`glow-card flex items-center gap-4 p-5 ${k.revoked ? "opacity-50" : ""}`}>
              <Key className="h-5 w-5 shrink-0 text-primary-400" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white">{k.name}</p>
                <p className="text-xs text-slate-500 font-mono">{k.keyPrefix}•••••••••••</p>
                <p className="text-[10px] text-slate-600">Scopes: {k.scopes.join(", ")}{k.lastUsedAt ? ` · Last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : " · Never used"}</p>
              </div>
              {k.revoked ? (
                <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-400">Revoked</span>
              ) : (
                <button onClick={() => revokeKey(k.id)} className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20">Revoke</button>
              )}
            </div>
          ))}
          {!initialLoading && keys.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No API keys. Create one to get started.</p>}
        </div>
      )}

      {/* Webhooks */}
      {tab === "webhooks" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Add Webhook</h3>
            <input value={hookUrl} onChange={e => setHookUrl(e.target.value)} placeholder="https://your-server.com/webhook" className="mb-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <p className="mb-2 text-xs text-slate-500">Events:</p>
            <div className="mb-3 flex flex-wrap gap-2">
              {EVENTS.map(ev => (
                <button key={ev} onClick={() => toggleEvent(ev)} className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${hookEvents.includes(ev) ? "bg-primary-600 text-white" : "border border-white/[0.08] text-slate-400 hover:text-white"}`}>{ev}</button>
              ))}
            </div>
            <button onClick={createHook} disabled={loading || !hookUrl} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500 disabled:opacity-40"><Plus className="mr-1 inline h-4 w-4" /> Create Webhook</button>
          </div>

          {newSecret && (
            <div className="glow-card border-accent-500/30 p-6">
              <p className="mb-2 text-sm font-semibold text-amber-400">Signing Secret (copy now):</p>
              <div className="flex items-center gap-2 rounded-lg bg-black/30 px-4 py-3">
                <code className="flex-1 text-xs text-accent-400 font-mono">{newSecret}</code>
                <button onClick={() => { copyText(newSecret); setNewSecret(""); }} className="shrink-0 rounded-lg bg-accent-500/20 px-3 py-1.5 text-xs font-medium text-accent-400 hover:bg-accent-500/30">Copy</button>
              </div>
            </div>
          )}

          {initialLoading && <div className="flex items-center gap-2 py-8 justify-center text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading...</div>}
          {!initialLoading && hooks.map(h => (
            <div key={h.id} className="glow-card flex items-center gap-4 p-5">
              <Webhook className={`h-5 w-5 shrink-0 ${h.enabled ? "text-accent-400" : "text-slate-600"}`} />
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium text-white">{h.url}</p>
                <p className="text-[10px] text-slate-500">{h.events.join(", ")}{h.failCount > 0 ? ` · ${h.failCount} failures` : ""}</p>
              </div>
              <button onClick={() => toggleHook(h.id, h.enabled)} className={`relative h-6 w-11 rounded-full transition-colors ${h.enabled ? "bg-primary-600" : "bg-white/10"}`}>
                <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform ${h.enabled ? "translate-x-5" : "translate-x-0"}`} />
              </button>
              <button onClick={() => deleteHook(h.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {!initialLoading && hooks.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No webhooks configured.</p>}
        </div>
      )}

      {/* API Docs */}
      {tab === "docs" && (
        <div className="glow-card p-6 space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-white">Scheduliz Public API</h3>
            <p className="mt-1 text-sm text-slate-400">RESTful API for managing posts and channels programmatically.</p>
          </div>
          <div>
            <h4 className="font-semibold text-white text-sm mb-2">Authentication</h4>
            <div className="rounded-lg bg-black/30 p-4"><code className="text-xs text-accent-400">Authorization: Bearer sk_live_your_api_key_here</code></div>
          </div>
          {[
            { method: "GET", path: "/api/v1/posts", desc: "List all posts. Query: ?limit=20&status=draft" },
            { method: "POST", path: "/api/v1/posts", desc: 'Create a post, optionally publishing it immediately. Body: {"content": "...", "platforms": ["twitter"], "scheduledAt": "ISO8601", "publish": true}' },
            { method: "GET", path: "/api/v1/posts/:id", desc: "Get a single post by ID" },
            { method: "PATCH", path: "/api/v1/posts/:id", desc: "Update a post. Body: any subset of post fields" },
            { method: "DELETE", path: "/api/v1/posts/:id", desc: "Delete a post" },
            { method: "GET", path: "/api/v1/channels", desc: "List connected channels" },
          ].map((ep, i) => (
            <div key={i} className="flex items-start gap-3 rounded-lg border border-white/[0.04] bg-white/[0.02] p-3">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${ep.method === "GET" ? "bg-blue-500/20 text-blue-400" : ep.method === "POST" ? "bg-accent-500/20 text-accent-400" : ep.method === "PATCH" ? "bg-amber-500/20 text-amber-400" : "bg-red-500/20 text-red-400"}`}>{ep.method}</span>
              <div>
                <code className="text-xs text-white font-mono">{ep.path}</code>
                <p className="mt-0.5 text-[11px] text-slate-500">{ep.desc}</p>
              </div>
            </div>
          ))}
          <div>
            <h4 className="font-semibold text-white text-sm mb-2">Webhook Events</h4>
            <div className="flex flex-wrap gap-2">
              {EVENTS.map(ev => <span key={ev} className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] text-slate-400">{ev}</span>)}
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-white text-sm mb-2">Scopes</h4>
            <div className="flex flex-wrap gap-2">
              {["posts:read", "posts:write", "channels:read", "*"].map(s => <span key={s} className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] text-slate-400 font-mono">{s}</span>)}
            </div>
          </div>
        </div>
      )}

      {/* Integrations */}
      {tab === "integrations" && (
        <div className="space-y-4">
          {[
            { name: "Zapier", desc: "Connect Scheduliz to 5,000+ apps. Trigger zaps on post events, create posts from other apps.", icon: "⚡", status: "Use Webhooks + API", color: "from-orange-500/20 to-amber-500/20" },
            { name: "n8n", desc: "Self-hosted workflow automation. Use the HTTP Request node with your API key to create and manage posts.", icon: "🔧", status: "Use Webhooks + API", color: "from-emerald-500/20 to-teal-500/20" },
            { name: "Make.com", desc: "Visual automation platform. Trigger scenarios with webhooks, create posts via HTTP module.", icon: "🔮", status: "Use Webhooks + API", color: "from-purple-500/20 to-pink-500/20" },
            { name: "Browser Extension", desc: "Quickly schedule posts from any webpage. Share articles, quotes, or images directly to Scheduliz.", icon: "🌐", status: "Coming Soon", color: "from-blue-500/20 to-cyan-500/20" },
            { name: "Mobile App", desc: "Manage your social media on the go. Available for iOS and Android.", icon: "📱", status: "Coming Soon", color: "from-indigo-500/20 to-violet-500/20" },
          ].map(int => (
            <div key={int.name} className="glow-card flex items-center gap-4 p-6">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${int.color} text-xl`}>{int.icon}</div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white">{int.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">{int.desc}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${int.status === "Coming Soon" ? "bg-slate-500/15 text-slate-400" : "bg-accent-500/15 text-accent-400"}`}>{int.status}</span>
            </div>
          ))}

          <div className="glow-card p-6">
            <h3 className="mb-3 text-sm font-semibold text-white">Quick Start: Zapier / n8n / Make.com</h3>
            <ol className="space-y-2 text-xs text-slate-400">
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-500/20 text-[10px] font-bold text-primary-400">1</span> Create an API key in the &quot;API Keys&quot; tab above</li>
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-500/20 text-[10px] font-bold text-primary-400">2</span> Set up a webhook to receive events (e.g., post.published)</li>
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-500/20 text-[10px] font-bold text-primary-400">3</span> Use <code className="font-mono text-primary-400">POST /api/v1/posts</code> with your API key to create posts</li>
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-500/20 text-[10px] font-bold text-primary-400">4</span> Verify webhook signatures using the signing secret and HMAC-SHA256</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
