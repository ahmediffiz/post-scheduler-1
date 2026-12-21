"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Users, UserPlus, Mail, Check, Trash2, Loader2,
  History, Copy, Pencil, LogOut, X, Crown,
} from "lucide-react";

type Tab = "members" | "activity";
type Role = "admin" | "member";

interface Team { id: number; name: string; ownerId: number; role: Role; isOwner: boolean }
interface Member { id: number; userId: number; role: Role; firstName: string; lastName: string; email: string; joinedAt: string; isOwner: boolean }
interface Invite { id: number; email: string; role: Role; status: string; createdAt: string; expiresAt: string }
interface Activity { id: number; action: string; entityType: string; details: string | null; user: string; createdAt: string }

type Row =
  | { kind: "member"; key: string; member: Member }
  | { kind: "invite"; key: string; invite: Invite };

const ROLE_BADGE: Record<Role, { label: string; cls: string }> = {
  admin: { label: "Admin", cls: "bg-primary-500/15 text-primary-400" },
  member: { label: "Member", cls: "bg-blue-500/15 text-blue-400" },
};

export default function TeamClient() {
  const [tab, setTab] = useState<Tab>("members");
  const [team, setTeam] = useState<Team | null>(null);
  const [meId, setMeId] = useState<number | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Invite form
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<Role>("member");
  const [sending, setSending] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState("");
  const [lastEmailSent, setLastEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);

  // Team name editing
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);

  const loadAll = useCallback(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMeId(d.user?.id ?? null)).catch(() => {});
    fetch("/api/team").then((r) => r.json()).then(setTeam).catch(() => {});
    fetch("/api/team/members").then((r) => r.json()).then(setMembers).catch(() => {});
    fetch("/api/team/invite").then((r) => r.json()).then(setInvites).catch(() => {});
    fetch("/api/activity?limit=30").then((r) => r.json()).then(setActivities).catch(() => {});
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const flash = (msg: string) => { setSuccess(msg); setTimeout(() => setSuccess(""), 2500); };

  const sendInvite = async () => {
    if (!invEmail.trim()) return;
    setSending(true);
    setError("");
    setLastInviteLink("");
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: invEmail.trim(), role: invRole }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to send invite"); return; }
      setInvites((p) => [data, ...p]);
      setLastInviteLink(data.inviteLink);
      setLastEmailSent(!!data.emailSent);
      setInvEmail("");
      flash(data.emailSent ? "Invite emailed!" : "Invite created!");
    } finally {
      setSending(false);
    }
  };

  const copyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateRole = async (id: number, role: Role) => {
    setError("");
    const res = await fetch(`/api/team/members/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    const data = await res.json();
    if (!res.ok) { setError(data.error || "Failed to update role"); return; }
    setMembers((p) => p.map((m) => (m.id === id ? { ...m, role } : m)));
    flash("Role updated!");
  };

  const removeMember = async (id: number, isSelf: boolean) => {
    if (!confirm(isSelf ? "Leave this team?" : "Remove this member from the team?")) return;
    setError("");
    const res = await fetch(`/api/team/members/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error || "Failed to remove member"); return; }
    setMembers((p) => p.filter((m) => m.id !== id));
    // Hard navigation on purpose: having removed yourself, your access to
    // this workspace is gone and its cached data must not be reused.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (isSelf) window.location.href = "/dashboard";
  };

  const saveName = async () => {
    if (!nameDraft.trim()) return;
    setSavingName(true);
    const res = await fetch("/api/team", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nameDraft.trim() }) });
    if (res.ok) {
      const data = await res.json();
      setTeam((p) => (p ? { ...p, name: data.name } : p));
      setEditingName(false);
      flash("Team renamed!");
    }
    setSavingName(false);
  };

  const isAdmin = team?.role === "admin";
  const pendingInvites = invites.filter((i) => i.status === "pending");

  const rows: Row[] = [
    ...members.map((m): Row => ({ kind: "member", key: `m${m.id}`, member: m })),
    ...pendingInvites.map((i): Row => ({ kind: "invite", key: `i${i.id}`, invite: i })),
  ];

  return (
    <div>
      {success && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" /> {success}
        </div>
      )}

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            {editingName ? (
              <>
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveName()}
                  autoFocus
                  className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-2xl font-bold text-white outline-none focus:border-primary-500/40"
                />
                <button onClick={saveName} disabled={savingName} className="text-accent-400 hover:text-accent-300">
                  {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                </button>
                <button onClick={() => setEditingName(false)} className="text-slate-500 hover:text-white"><X className="h-4 w-4" /></button>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-white">{team?.name || "Team"}</h1>
                {isAdmin && (
                  <button onClick={() => { setNameDraft(team?.name || ""); setEditingName(true); }} className="text-slate-500 hover:text-white">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-400">
            {members.length} member{members.length !== 1 ? "s" : ""} · You are {isAdmin ? "an Admin" : "a Member"}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { key: "members" as Tab, label: "Members", icon: Users },
          { key: "activity" as Tab, label: "Activity", icon: History },
        ].map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all ${tab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">{error}</div>
      )}

      {tab === "members" && (
        <div className="space-y-6">
          {isAdmin && (
            <div className="glow-card p-6">
              <h3 className="mb-4 text-sm font-semibold text-white">Invite a Team Member</h3>
              <div className="flex flex-wrap gap-3">
                <input
                  value={invEmail}
                  onChange={(e) => setInvEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendInvite()}
                  placeholder="colleague@company.com"
                  type="email"
                  className="flex-1 min-w-[200px] rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40"
                />
                <select value={invRole} onChange={(e) => setInvRole(e.target.value as Role)} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none [color-scheme:dark]">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
                <button onClick={sendInvite} disabled={sending || !invEmail.trim()} className="flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-500 disabled:opacity-40">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Invite
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Admins have full access. Members can create and schedule posts, but can&apos;t manage billing or team settings.
              </p>
              {lastInviteLink && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-black/30 px-4 py-3">
                  <code className="flex-1 truncate text-xs font-mono text-primary-400">{lastInviteLink}</code>
                  <button onClick={() => copyLink(lastInviteLink)} className="shrink-0 rounded-lg bg-primary-500/20 px-3 py-1.5 text-xs font-medium text-primary-400 hover:bg-primary-500/30">
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  </button>
                </div>
              )}
              {lastInviteLink && <p className="mt-1.5 text-[11px] text-slate-600">{lastEmailSent ? "We emailed this invite. You can also share the link directly." : "We couldn't send the email — share this link with your teammate directly."}</p>}
            </div>
          )}

          <div className="space-y-3">
            {rows.map((row) => {
              if (row.kind === "member") {
                const m = row.member;
                const badge = ROLE_BADGE[m.role] || ROLE_BADGE.member;
                return (
                  <div key={row.key} className="glow-card flex flex-wrap items-center gap-4 p-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-purple-500 text-sm font-bold text-white">
                      {m.firstName?.[0]}{m.lastName?.[0]}
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <p className="flex items-center gap-1.5 font-semibold text-white">
                        {m.firstName} {m.lastName}
                        {m.isOwner && <Crown className="h-3.5 w-3.5 text-amber-400" aria-label="Team owner" />}
                        {m.userId === meId && <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-slate-400">You</span>}
                      </p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </div>
                    <span className="rounded-full bg-accent-500/15 px-2 py-0.5 text-[10px] font-medium text-accent-400">Active</span>
                    {isAdmin && !m.isOwner ? (
                      <select value={m.role} onChange={(e) => updateRole(m.id, e.target.value as Role)} className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-xs text-white outline-none [color-scheme:dark]">
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                      </select>
                    ) : (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>
                    )}
                    {!m.isOwner && (isAdmin || m.userId === meId) && (
                      <button
                        onClick={() => removeMember(m.id, m.userId === meId)}
                        className="text-red-400 hover:text-red-300"
                        title={m.userId === meId ? "Leave team" : "Remove"}
                      >
                        {m.userId === meId ? <LogOut className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    )}
                  </div>
                );
              }
              const inv = row.invite;
              const badge = ROLE_BADGE[inv.role] || ROLE_BADGE.member;
              return (
                <div key={row.key} className="glow-card flex items-center gap-4 p-5 opacity-80">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06]">
                    <Mail className="h-4 w-4 text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <p className="font-semibold text-white">{inv.email}</p>
                    <p className="text-xs text-slate-500">Invited {new Date(inv.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-400">Pending</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>
                </div>
              );
            })}
            {rows.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No team members yet.</p>}
          </div>
        </div>
      )}

      {tab === "activity" && (
        <div className="glow-card p-6">
          <h3 className="mb-4 text-lg font-semibold text-white">Activity Log</h3>
          {activities.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No activity recorded yet.</p>}
          <div className="space-y-3">
            {activities.map((a) => (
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
    </div>
  );
}
