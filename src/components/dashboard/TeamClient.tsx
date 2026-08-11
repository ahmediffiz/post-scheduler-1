"use client";

import { useState, useEffect } from "react";
import {
  Users, UserPlus, Shield, Eye, Mail, Clock, Check,
  Trash2, Plus, Loader2, Bell, MessageSquare, ClipboardList,
  History, Building2, ChevronDown, X,
} from "lucide-react";

type Tab = "members" | "invites" | "workspaces" | "tasks" | "activity" | "notifications";

interface Member { id: number; userId: number; role: string; firstName: string; lastName: string; email: string; joinedAt: string; }
interface Invite { id: number; email: string; role: string; status: string; createdAt: string; }
interface Workspace { id: number; name: string; slug: string; createdAt: string; }
interface Task { id: number; title: string; description: string | null; status: string; assignee: string | null; dueDate: string | null; createdAt: string; }
interface Activity { id: number; action: string; entityType: string; details: string | null; user: string; createdAt: string; }
interface Notification { id: number; type: string; title: string; message: string | null; read: boolean; createdAt: string; }

const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  admin: { label: "Admin", cls: "bg-primary-500/15 text-primary-400" },
  editor: { label: "Editor", cls: "bg-blue-500/15 text-blue-400" },
  viewer: { label: "Viewer", cls: "bg-slate-500/15 text-slate-400" },
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  todo: { label: "To Do", cls: "bg-slate-500/15 text-slate-400" },
  in_progress: { label: "In Progress", cls: "bg-blue-500/15 text-blue-400" },
  done: { label: "Done", cls: "bg-accent-500/15 text-accent-400" },
};

export default function TeamClient() {
  const [tab, setTab] = useState<Tab>("members");
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [tasksList, setTasksList] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");

  // Forms
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState("member");
  const [wsName, setWsName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");

  useEffect(() => {
    fetch("/api/team/members").then(r => r.json()).then(setMembers).catch(() => {});
    fetch("/api/team/invite").then(r => r.json()).then(setInvites).catch(() => {});
    fetch("/api/workspaces").then(r => r.json()).then(setWorkspaces).catch(() => {});
    fetch("/api/tasks").then(r => r.json()).then(setTasksList).catch(() => {});
    fetch("/api/activity?limit=30").then(r => r.json()).then(setActivities).catch(() => {});
    fetch("/api/notifications").then(r => r.json()).then(setNotifs).catch(() => {});
  }, []);

  const flash = (msg: string) => { setSuccess(msg); setTimeout(() => setSuccess(""), 2000); };

  const sendInvite = async () => {
    if (!invEmail) return;
    setLoading(true);
    const res = await fetch("/api/team/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId: workspaces[0]?.id || 1, email: invEmail, role: invRole }) });
    if (res.ok) { const inv = await res.json(); setInvites(p => [inv, ...p]); setInvEmail(""); flash("Invite sent!"); }
    setLoading(false);
  };

  const updateRole = async (id: number, role: string) => {
    await fetch(`/api/team/members/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    setMembers(p => p.map(m => m.id === id ? { ...m, role } : m));
    flash("Role updated!");
  };

  const removeMember = async (id: number) => {
    await fetch(`/api/team/members/${id}`, { method: "DELETE" });
    setMembers(p => p.filter(m => m.id !== id));
  };

  const createWorkspace = async () => {
    if (!wsName) return;
    const res = await fetch("/api/workspaces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: wsName }) });
    if (res.ok) { const ws = await res.json(); setWorkspaces(p => [ws, ...p]); setWsName(""); flash("Workspace created!"); }
  };

  const delWorkspace = async (id: number) => {
    await fetch(`/api/workspaces/${id}`, { method: "DELETE" });
    setWorkspaces(p => p.filter(w => w.id !== id));
  };

  const createTask = async () => {
    if (!taskTitle) return;
    const res = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: taskTitle, description: taskDesc, assignedTo: members[0]?.userId || 1 }) });
    if (res.ok) { const t = await res.json(); setTasksList(p => [{ ...t, assignee: "Unassigned", dueDate: t.dueDate ?? null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...p]); setTaskTitle(""); setTaskDesc(""); flash("Task created!"); }
  };

  const updateTaskStatus = async (id: number, status: string) => {
    await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setTasksList(p => p.map(t => t.id === id ? { ...t, status } : t));
  };

  const delTask = async (id: number) => {
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    setTasksList(p => p.filter(t => t.id !== id));
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markAllRead: true, userId: 1 }) });
    setNotifs(p => p.map(n => ({ ...n, read: true })));
    flash("All marked as read!");
  };

  const tabs: { key: Tab; label: string; icon: typeof Users; count?: number }[] = [
    { key: "members", label: "Members", icon: Users, count: members.length },
    { key: "invites", label: "Invites", icon: Mail, count: invites.filter(i => i.status === "pending").length },
    { key: "workspaces", label: "Workspaces", icon: Building2, count: workspaces.length },
    { key: "tasks", label: "Tasks", icon: ClipboardList, count: tasksList.filter(t => t.status !== "done").length },
    { key: "activity", label: "Activity", icon: History },
    { key: "notifications", label: "Notifications", icon: Bell, count: notifs.filter(n => !n.read).length },
  ];

  return (
    <div>
      {success && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" /> {success}
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Team</h1>
        <p className="mt-1 text-sm text-slate-400">Manage members, workspaces, tasks, and activity.</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all ${tab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
            <t.icon className="h-3.5 w-3.5" /> {t.label}
            {t.count !== undefined && t.count > 0 && <span className="ml-1 rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px]">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* Members */}
      {tab === "members" && (
        <div className="space-y-3">
          {members.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No team members yet. Send an invite to get started.</p>}
          {members.map(m => {
            const badge = ROLE_BADGE[m.role] || ROLE_BADGE.viewer;
            return (
              <div key={m.id} className="glow-card flex items-center gap-4 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-purple-500 text-sm font-bold text-white">
                  {m.firstName?.[0]}{m.lastName?.[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white">{m.firstName} {m.lastName}</p>
                  <p className="text-xs text-slate-500">{m.email}</p>
                </div>
                <select value={m.role} onChange={e => updateRole(m.id, e.target.value)} className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-xs text-white outline-none [color-scheme:dark]">
                  <option value="admin">Admin</option>
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>
                <button onClick={() => removeMember(m.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
        </div>
      )}

      {/* Invites */}
      {tab === "invites" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Send Invite</h3>
            <div className="flex flex-wrap gap-3">
              <input value={invEmail} onChange={e => setInvEmail(e.target.value)} placeholder="colleague@company.com" type="email" className="flex-1 min-w-[200px] rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
              <select value={invRole} onChange={e => setInvRole(e.target.value)} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none [color-scheme:dark]">
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button onClick={sendInvite} disabled={loading || !invEmail} className="flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-500 disabled:opacity-40">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Send
              </button>
            </div>
          </div>
          {invites.map(inv => (
            <div key={inv.id} className="glow-card flex items-center gap-4 p-4">
              <Mail className="h-4 w-4 shrink-0 text-slate-500" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white">{inv.email}</p>
                <p className="text-[10px] text-slate-500">Role: {inv.role} · Sent {new Date(inv.createdAt).toLocaleDateString()}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${inv.status === "pending" ? "bg-amber-500/15 text-amber-400" : inv.status === "accepted" ? "bg-accent-500/15 text-accent-400" : "bg-slate-500/15 text-slate-400"}`}>{inv.status}</span>
            </div>
          ))}
          {invites.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No invites sent yet.</p>}
        </div>
      )}

      {/* Workspaces */}
      {tab === "workspaces" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Create Workspace</h3>
            <div className="flex gap-3">
              <input value={wsName} onChange={e => setWsName(e.target.value)} placeholder="Brand name or client" className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
              <button onClick={createWorkspace} className="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-500"><Plus className="h-4 w-4" /></button>
            </div>
          </div>
          {workspaces.map(ws => (
            <div key={ws.id} className="glow-card flex items-center gap-4 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/20 to-purple-500/20">
                <Building2 className="h-5 w-5 text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white">{ws.name}</p>
                <p className="text-xs text-slate-500">/{ws.slug}</p>
              </div>
              <button onClick={() => delWorkspace(ws.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {workspaces.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No workspaces yet.</p>}
        </div>
      )}

      {/* Tasks */}
      {tab === "tasks" && (
        <div className="space-y-4">
          <div className="glow-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Create Task</h3>
            <input value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Task title" className="mb-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <input value={taskDesc} onChange={e => setTaskDesc(e.target.value)} placeholder="Description (optional)" className="mb-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40" />
            <button onClick={createTask} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-500"><Plus className="mr-1 inline h-4 w-4" /> Create Task</button>
          </div>
          {tasksList.map(t => {
            const badge = STATUS_BADGE[t.status] || STATUS_BADGE.todo;
            return (
              <div key={t.id} className="glow-card flex items-center gap-4 p-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{t.description}</p>}
                  <p className="mt-1 text-[10px] text-slate-600">{t.assignee || "Unassigned"}{t.dueDate ? ` · Due ${new Date(t.dueDate).toLocaleDateString()}` : ""}</p>
                </div>
                <select value={t.status} onChange={e => updateTaskStatus(t.id, e.target.value)} className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-xs text-white outline-none [color-scheme:dark]">
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>
                <button onClick={() => delTask(t.id)} className="text-red-400 hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}
          {tasksList.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No tasks yet.</p>}
        </div>
      )}

      {/* Activity Log */}
      {tab === "activity" && (
        <div className="glow-card p-6">
          <h3 className="mb-4 text-lg font-semibold text-white">Activity Log</h3>
          {activities.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No activity recorded yet.</p>}
          <div className="space-y-3">
            {activities.map(a => (
              <div key={a.id} className="flex items-start gap-3 border-b border-white/[0.04] pb-3 last:border-0">
                <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-500" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-300">
                    <span className="font-medium text-white">{a.user}</span>{" "}
                    <span className="text-slate-500">{a.action.replace(/_/g, " ")}</span>{" "}
                    <span className="text-slate-400">{a.entityType}</span>
                  </p>
                  {a.details && <p className="mt-0.5 text-xs text-slate-600">{a.details}</p>}
                  <p className="mt-0.5 text-[10px] text-slate-700">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notifications */}
      {tab === "notifications" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">Notifications</h3>
            {notifs.some(n => !n.read) && (
              <button onClick={markAllRead} className="text-xs text-primary-400 hover:text-primary-300">Mark all as read</button>
            )}
          </div>
          {notifs.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No notifications yet.</p>}
          {notifs.map(n => (
            <div key={n.id} className={`glow-card flex items-start gap-3 p-4 ${n.read ? "opacity-50" : ""}`}>
              <Bell className={`mt-0.5 h-4 w-4 shrink-0 ${n.read ? "text-slate-600" : "text-primary-400"}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white">{n.title}</p>
                {n.message && <p className="mt-0.5 text-xs text-slate-400 line-clamp-2">{n.message}</p>}
                <p className="mt-1 text-[10px] text-slate-600">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
              {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-500" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
