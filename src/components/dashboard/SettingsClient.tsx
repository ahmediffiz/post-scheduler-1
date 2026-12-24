"use client";

import { useState, useEffect, useMemo } from "react";
import { listTimeZones, getBrowserTimeZone } from "@/lib/timezone";
import { useTimeZone } from "./TimezoneProvider";
import Link from "next/link";
import {
  User,
  Bell,
  Shield,
  Link2,
  Save,
  Check,
  Loader2,
  AlertTriangle,
  Trash2,
} from "lucide-react";
import PlatformIcon, { getPlatformConfig } from "./PlatformIcon";

const tabs = [
  { key: "profile", label: "Profile", icon: User },
  { key: "accounts", label: "Connected Accounts", icon: Link2 },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "security", label: "Security", icon: Shield },
  { key: "danger", label: "Danger Zone", icon: AlertTriangle },
];

type ProfileUser = {
  firstName: string;
  lastName: string;
  email: string;
  company: string | null;
  timezone: string;
};

interface Channel {
  id: number;
  platform: string;
  name: string;
  handle: string;
  connected: boolean;
}

interface NotificationPrefs {
  postPublished: boolean;
  postFailed: boolean;
  weeklySummary: boolean;
}

export default function SettingsClient({ user }: { user: ProfileUser }) {
  const [activeTab, setActiveTab] = useState("profile");
  const [saved, setSaved] = useState(false);

  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [email, setEmail] = useState(user.email);
  const [company, setCompany] = useState(user.company ?? "");
  const [timezone, setTimezone] = useState(user.timezone);
  const tzOptions = useMemo(() => {
    const zones = listTimeZones();
    return zones.includes(user.timezone) ? zones : [user.timezone, ...zones];
  }, [user.timezone]);
  const { setTimeZone: setAppTimeZone } = useTimeZone();
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Connected accounts
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<number | null>(null);

  // Notifications
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [prefsSaving, setPrefsSaving] = useState<string | null>(null);

  // Security
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Danger zone
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isTeamOwner, setIsTeamOwner] = useState(false);
  const [teamMemberCount, setTeamMemberCount] = useState(0);

  const initials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "?";

  const flash = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSaveProfile = async () => {
    setProfileError(null);
    setProfileSaving(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email, company, timezone }),
      });
      // Read as text first: an empty/non-JSON body (e.g. a crashed route) must not crash the UI.
      const text = await res.text();
      let data: { error?: string; user?: { firstName: string; lastName: string; email: string; company: string | null; timezone: string } } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        /* non-JSON body */
      }
      if (!res.ok || !data.user) {
        throw new Error(data.error || `Failed to save profile (server returned ${res.status}${text ? "" : ", empty response"})`);
      }
      setFirstName(data.user.firstName);
      setLastName(data.user.lastName);
      setEmail(data.user.email);
      setCompany(data.user.company ?? "");
      setTimezone(data.user.timezone);
      setAppTimeZone(data.user.timezone);
      flash();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setProfileSaving(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "accounts" || channels !== null) return;
    // Kick off the request first so no setState runs synchronously in the effect body.
    const request = fetch("/api/channels").then((r) => r.json());
    let cancelled = false;
    request.then((data) => { if (!cancelled) setChannels(data); }).catch(() => { if (!cancelled) setChannels([]); });
    return () => { cancelled = true; };
  }, [activeTab, channels]);

  useEffect(() => {
    if (activeTab !== "notifications" || prefs !== null) return;
    const request = fetch("/api/user/notifications").then((r) => r.json());
    let cancelled = false;
    request.then((data) => { if (!cancelled) setPrefs(data); }).catch(() => {});
    return () => { cancelled = true; };
  }, [activeTab, prefs]);

  useEffect(() => {
    if (activeTab !== "danger") return;
    let cancelled = false;
    fetch("/api/team").then((r) => r.json()).then((t) => { if (!cancelled) setIsTeamOwner(!!t.isOwner); }).catch(() => {});
    fetch("/api/team/members").then((r) => r.json()).then((m) => { if (!cancelled) setTeamMemberCount(Array.isArray(m) ? m.length : 0); }).catch(() => {});
    return () => { cancelled = true; };
  }, [activeTab]);

  const disconnectChannel = async (id: number) => {
    setDisconnectingId(id);
    await fetch(`/api/channels/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connected: false }),
    });
    setChannels((prev) => (prev ? prev.map((c) => (c.id === id ? { ...c, connected: false } : c)) : prev));
    setDisconnectingId(null);
    flash();
  };

  const togglePref = async (key: keyof NotificationPrefs) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setPrefsSaving(key);
    await fetch("/api/user/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: next[key] }),
    });
    setPrefsSaving(null);
  };

  const handleChangePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(false);
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords don't match");
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(true);
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await fetch("/api/user", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete account");
      // Hard navigation on purpose: the account no longer exists, so no
      // client-side cache of it should survive the transition.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/";
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete account");
      setDeleting(false);
    }
  };

  const connectedChannels = (channels || []).filter((c) => c.connected);
  const disconnectedChannels = (channels || []).filter((c) => !c.connected);

  return (
    <div>
      {/* Success toast */}
      {saved && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" />
          Settings saved successfully!
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your account settings and preferences.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Tabs sidebar */}
        <div className="w-full lg:w-56 shrink-0">
          <nav className="flex flex-row gap-1 lg:flex-col overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  activeTab === tab.key
                    ? "bg-primary-600/15 text-primary-400"
                    : tab.key === "danger"
                    ? "text-red-400/70 hover:bg-red-500/5 hover:text-red-400"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1">
          {activeTab === "profile" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Profile Settings
              </h2>
              <div className="space-y-5">
                <div className="flex items-center gap-4 pb-6 border-b border-white/[0.06]">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-purple-500 text-xl font-bold text-white">
                    {initials}
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">
                      Manage your subscription on the{" "}
                      <Link href="/dashboard/billing" className="text-primary-400 hover:text-primary-300">Billing page</Link>.
                    </p>
                  </div>
                </div>

                {profileError && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                    {profileError}
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      First Name
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Company
                  </label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Timezone
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]"
                  >
                    {tzOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Scheduled times are entered and shown in this timezone.
                    {getBrowserTimeZone() !== timezone && (
                      <>
                        {" "}
                        <button
                          type="button"
                          onClick={() => setTimezone(getBrowserTimeZone())}
                          className="text-primary-400 hover:text-primary-300"
                        >
                          Use this device&apos;s timezone ({getBrowserTimeZone()})
                        </button>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex justify-end pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={handleSaveProfile}
                    disabled={profileSaving}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {profileSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "accounts" && (
            <div className="glow-card p-6">
              <h2 className="mb-2 text-lg font-semibold text-white">Connected Accounts</h2>
              <p className="mb-6 text-xs text-slate-500">
                Channels connected here are shared with your whole team.{" "}
                <Link href="/dashboard/channels" className="text-primary-400 hover:text-primary-300">Connect a new channel →</Link>
              </p>

              {channels === null ? (
                <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary-400" /></div>
              ) : (
                <div className="space-y-3">
                  {connectedChannels.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4">
                      <PlatformIcon platform={c.platform} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white">{c.name}</p>
                        <p className="text-xs text-slate-500">{getPlatformConfig(c.platform).label} · {c.handle}</p>
                      </div>
                      <button
                        onClick={() => disconnectChannel(c.id)}
                        disabled={disconnectingId === c.id}
                        className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        {disconnectingId === c.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Disconnect"}
                      </button>
                    </div>
                  ))}
                  {connectedChannels.length === 0 && (
                    <p className="py-6 text-center text-sm text-slate-500">No channels connected yet.</p>
                  )}
                  {disconnectedChannels.length > 0 && (
                    <>
                      <p className="pt-4 text-xs font-medium text-slate-500">Disconnected</p>
                      {disconnectedChannels.map((c) => (
                        <div key={c.id} className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 opacity-60">
                          <PlatformIcon platform={c.platform} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white">{c.name}</p>
                            <p className="text-xs text-slate-500">{getPlatformConfig(c.platform).label} · {c.handle}</p>
                          </div>
                          <span className="text-xs text-slate-600">Disconnected</span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Notification Settings
              </h2>
              {!prefs ? (
                <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary-400" /></div>
              ) : (
                <div className="space-y-4">
                  {[
                    { key: "postPublished" as const, title: "Post published", desc: "Get notified when a scheduled post is published" },
                    { key: "postFailed" as const, title: "Post failed", desc: "Alert when a post fails to publish" },
                    { key: "weeklySummary" as const, title: "Weekly summary", desc: "Receive a weekly posting-activity summary" },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-xl border border-white/[0.04] bg-white/[0.02] p-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-white">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500">{item.desc}</p>
                      </div>
                      <button
                        onClick={() => togglePref(item.key)}
                        disabled={prefsSaving === item.key}
                        className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-60 ${
                          prefs[item.key] ? "bg-primary-600" : "bg-white/10"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform ${
                            prefs[item.key] ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "security" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Security Settings
              </h2>
              <div className="space-y-5">
                {passwordError && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">{passwordError}</div>
                )}
                {passwordSuccess && (
                  <div className="rounded-xl border border-accent-500/20 bg-accent-500/10 px-4 py-3 text-sm text-accent-400">Password updated.</div>
                )}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={6}
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>
                <div className="flex justify-end pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={handleChangePassword}
                    disabled={passwordSaving || !currentPassword || !newPassword}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 hover:bg-primary-500 disabled:opacity-50"
                  >
                    {passwordSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Update Password
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "danger" && (
            <div className="glow-card border-red-500/20 p-6">
              <h2 className="mb-2 text-lg font-semibold text-red-400">Danger Zone</h2>
              <p className="mb-6 text-sm text-slate-400">Deleting your account is permanent and can&apos;t be undone.</p>

              <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <div>
                    <p className="text-sm font-medium text-white">Delete Account</p>
                    <p className="mt-1 text-xs text-slate-400">
                      This deletes your account and every post and channel it owns.
                      {isTeamOwner && teamMemberCount > 1 && (
                        <> You&apos;re the owner of a team with {teamMemberCount - 1} other member{teamMemberCount - 1 !== 1 ? "s" : ""} — deleting your account removes the whole team&apos;s shared posts and channels for everyone.</>
                      )}
                    </p>

                    {!showDeleteConfirm ? (
                      <button
                        onClick={() => setShowDeleteConfirm(true)}
                        className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete my account
                      </button>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {deleteError && <p className="text-xs text-red-400">{deleteError}</p>}
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">Confirm your password</label>
                          <input
                            type="password"
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white outline-none focus:border-red-500/40"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            Type <span className="font-mono text-red-400">DELETE</span> to confirm
                          </label>
                          <input
                            type="text"
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white outline-none focus:border-red-500/40"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={handleDeleteAccount}
                            disabled={deleting || deleteConfirmText !== "DELETE" || !deletePassword}
                            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                            Permanently Delete
                          </button>
                          <button
                            onClick={() => { setShowDeleteConfirm(false); setDeleteError(null); setDeletePassword(""); setDeleteConfirmText(""); }}
                            className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-4 py-2 text-xs text-slate-300 hover:bg-white/[0.08]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
