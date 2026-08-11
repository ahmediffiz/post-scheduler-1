"use client";

import { useState, useEffect } from "react";
import {
  Repeat,
  Rss,
  FileText,
  Clock,
  Tags,
  Upload,
  Plus,
  Trash2,
  Check,
  X,
  Loader2,
  Settings,
} from "lucide-react";
import PlatformIcon from "./PlatformIcon";

type Tab = "templates" | "timeslots" | "rss" | "categories" | "bulk";

interface Template { id: number; name: string; content: string; platforms: string[]; }
interface TimeSlot { id: number; name: string; days: number[]; time: string; platforms: string[]; enabled: boolean; }
interface RSSFeed { id: number; name: string; url: string; platforms: string[]; autoPublish: boolean; enabled: boolean; template: string; }
interface Category { id: number; name: string; color: string; }

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AutomationClient() {
  const [tab, setTab] = useState<Tab>("templates");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [feeds, setFeeds] = useState<RSSFeed[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");

  // Bulk import
  const [bulkText, setBulkText] = useState("");
  const [bulkPlatform, setBulkPlatform] = useState("twitter");

  // Forms
  const [tmplName, setTmplName] = useState("");
  const [tmplContent, setTmplContent] = useState("");
  const [slotName, setSlotName] = useState("");
  const [slotTime, setSlotTime] = useState("09:00");
  const [slotDays, setSlotDays] = useState<number[]>([1,2,3,4,5]);
  const [feedName, setFeedName] = useState("");
  const [feedUrl, setFeedUrl] = useState("");
  const [catName, setCatName] = useState("");
  const [catColor, setCatColor] = useState("#8b5cf6");

  useEffect(() => {
    fetch("/api/templates").then(r => r.json()).then(setTemplates).catch(() => {});
    fetch("/api/time-slots").then(r => r.json()).then(setSlots).catch(() => {});
    fetch("/api/rss").then(r => r.json()).then(setFeeds).catch(() => {});
    fetch("/api/categories").then(r => r.json()).then(setCats).catch(() => {});
  }, []);

  const flash = (msg: string) => { setSuccess(msg); setTimeout(() => setSuccess(""), 2000); };

  const addTemplate = async () => {
    if (!tmplName || !tmplContent) return;
    const res = await fetch("/api/templates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: tmplName, content: tmplContent }) });
    if (res.ok) { const t = await res.json(); setTemplates(p => [t, ...p]); setTmplName(""); setTmplContent(""); flash("Template saved!"); }
  };

  const delTemplate = async (id: number) => {
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    setTemplates(p => p.filter(t => t.id !== id));
  };

  const addSlot = async () => {
    if (!slotName || !slotTime) return;
    const res = await fetch("/api/time-slots", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: slotName, time: slotTime, days: slotDays }) });
    if (res.ok) { const s = await res.json(); setSlots(p => [s, ...p]); setSlotName(""); flash("Time slot created!"); }
  };

  const delSlot = async (id: number) => {
    await fetch(`/api/time-slots/${id}`, { method: "DELETE" });
    setSlots(p => p.filter(s => s.id !== id));
  };

  const toggleSlot = async (id: number, enabled: boolean) => {
    await fetch(`/api/time-slots/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !enabled }) });
    setSlots(p => p.map(s => s.id === id ? { ...s, enabled: !enabled } : s));
  };

  const addFeed = async () => {
    if (!feedName || !feedUrl) return;
    const res = await fetch("/api/rss", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: feedName, url: feedUrl }) });
    if (res.ok) { const f = await res.json(); setFeeds(p => [f, ...p]); setFeedName(""); setFeedUrl(""); flash("RSS feed added!"); }
  };

  const delFeed = async (id: number) => {
    await fetch(`/api/rss/${id}`, { method: "DELETE" });
    setFeeds(p => p.filter(f => f.id !== id));
  };

  const addCat = async () => {
    if (!catName) return;
    const res = await fetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: catName, color: catColor }) });
    if (res.ok) { const c = await res.json(); setCats(p => [c, ...p]); setCatName(""); flash("Category created!"); }
  };

  const delCat = async (id: number) => {
    await fetch(`/api/categories/${id}`, { method: "DELETE" });
    setCats(p => p.filter(c => c.id !== id));
  };

  const handleBulkImport = async () => {
    const lines = bulkText.split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return;
    setLoading(true);
    const res = await fetch("/api/posts/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ posts: lines.map(content => ({ content, platforms: [bulkPlatform] })) }) });
    const data = await res.json();
    setLoading(false);
    setBulkText("");
    flash(`${data.created} posts imported!`);
  };

  const tabs: { key: Tab; label: string; icon: typeof FileText }[] = [
    { key: "templates", label: "Templates", icon: FileText },
    { key: "timeslots", label: "Time Slots", icon: Clock },
    { key: "rss", label: "RSS Feeds", icon: Rss },
    { key: "categories", label: "Categories", icon: Tags },
    { key: "bulk", label: "Bulk Import", icon: Upload },
  ];

  return (
    <div>
      {success && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" /> {success}
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Automation</h1>
        <p className="mt-1 text-sm text-slate-400">Templates, time slots, RSS feeds, categories & bulk import.</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${tab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* Templates */}
      {tab === "templates" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Create Template</h3>
            <input value={tmplName} onChange={e => setTmplName(e.target.value)} placeholder="Template name" className="mb-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <textarea value={tmplContent} onChange={e => setTmplContent(e.target.value)} placeholder="Template content..." rows={4} className="mb-3 w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <button onClick={addTemplate} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500"><Plus className="mr-1 inline h-4 w-4" /> Save Template</button>
          </div>
          {templates.map(t => (
            <div key={t.id} className="glow-card flex items-start justify-between p-5">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white">{t.name}</p>
                <p className="mt-1 line-clamp-2 text-sm text-slate-400">{t.content}</p>
              </div>
              <button onClick={() => delTemplate(t.id)} className="ml-3 shrink-0 text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {templates.length === 0 && <p className="text-center text-sm text-slate-500 py-8">No templates yet. Create one above.</p>}
        </div>
      )}

      {/* Time Slots */}
      {tab === "timeslots" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Add Time Slot</h3>
            <div className="flex flex-wrap gap-3">
              <input value={slotName} onChange={e => setSlotName(e.target.value)} placeholder="Slot name (e.g. Morning)" className="flex-1 min-w-[150px] rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
              <input type="time" value={slotTime} onChange={e => setSlotTime(e.target.value)} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]" />
            </div>
            <div className="mt-3 flex gap-2">
              {DAY_LABELS.map((d, i) => (
                <button key={i} onClick={() => setSlotDays(p => p.includes(i) ? p.filter(x => x !== i) : [...p, i])} className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium transition-all ${slotDays.includes(i) ? "bg-primary-600 text-white" : "border border-white/[0.08] text-slate-500 hover:text-white"}`}>{d}</button>
              ))}
            </div>
            <button onClick={addSlot} className="mt-3 rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500"><Plus className="mr-1 inline h-4 w-4" /> Add Slot</button>
          </div>
          {slots.map(s => (
            <div key={s.id} className="glow-card flex items-center justify-between p-5">
              <div>
                <p className="font-semibold text-white">{s.name}</p>
                <p className="mt-1 text-xs text-slate-500">{s.time} · {s.days.map(d => DAY_LABELS[d]).join(", ")}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => toggleSlot(s.id, s.enabled)} className={`relative h-6 w-11 rounded-full transition-colors ${s.enabled ? "bg-primary-600" : "bg-white/10"}`}>
                  <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform ${s.enabled ? "translate-x-5" : "translate-x-0"}`} />
                </button>
                <button onClick={() => delSlot(s.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {slots.length === 0 && <p className="text-center text-sm text-slate-500 py-8">No time slots yet.</p>}
        </div>
      )}

      {/* RSS Feeds */}
      {tab === "rss" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Add RSS Feed</h3>
            <input value={feedName} onChange={e => setFeedName(e.target.value)} placeholder="Feed name" className="mb-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <input value={feedUrl} onChange={e => setFeedUrl(e.target.value)} placeholder="https://example.com/feed.xml" className="mb-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <button onClick={addFeed} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500"><Plus className="mr-1 inline h-4 w-4" /> Add Feed</button>
          </div>
          {feeds.map(f => (
            <div key={f.id} className="glow-card flex items-center justify-between p-5">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white">{f.name}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{f.url}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${f.enabled ? "bg-accent-500/15 text-accent-400" : "bg-slate-500/15 text-slate-400"}`}>
                  {f.enabled ? "Active" : "Paused"}
                </span>
                <button onClick={() => delFeed(f.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {feeds.length === 0 && <p className="text-center text-sm text-slate-500 py-8">No RSS feeds yet.</p>}
        </div>
      )}

      {/* Categories */}
      {tab === "categories" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Create Category</h3>
            <div className="flex gap-3">
              <input value={catName} onChange={e => setCatName(e.target.value)} placeholder="Category name" className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
              <input type="color" value={catColor} onChange={e => setCatColor(e.target.value)} className="h-10 w-10 rounded-lg border border-white/[0.08] bg-transparent cursor-pointer" />
              <button onClick={addCat} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500"><Plus className="inline h-4 w-4" /></button>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {cats.map(c => (
              <div key={c.id} className="glow-card flex items-center gap-3 px-4 py-3">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="text-sm font-medium text-white">{c.name}</span>
                <button onClick={() => delCat(c.id)} className="text-red-400 hover:text-red-300"><X className="h-3 w-3" /></button>
              </div>
            ))}
          </div>
          {cats.length === 0 && <p className="text-center text-sm text-slate-500 py-8">No categories yet.</p>}
        </div>
      )}

      {/* Bulk Import */}
      {tab === "bulk" && (
        <div className="glow-card p-6">
          <h3 className="mb-2 text-sm font-semibold text-white">Bulk Import Posts</h3>
          <p className="mb-4 text-xs text-slate-500">Enter one post per line. Each line becomes a separate draft post.</p>
          <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={10} placeholder="First post content here&#10;Second post goes here&#10;Third post..." className="mb-3 w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
          <div className="flex items-center gap-3">
            <select value={bulkPlatform} onChange={e => setBulkPlatform(e.target.value)} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white outline-none [color-scheme:dark]">
              <option value="twitter">Twitter/X</option>
              <option value="linkedin">LinkedIn</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
            </select>
            <button onClick={handleBulkImport} disabled={loading || !bulkText.trim()} className="flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500 disabled:opacity-40">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Import {bulkText.split("\n").filter(l => l.trim()).length} Posts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
