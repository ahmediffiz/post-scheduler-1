"use client";

import { useState } from "react";
import {
  User,
  Bell,
  Shield,
  CreditCard,
  Palette,
  Globe,
  Save,
  Check,
  Loader2,
} from "lucide-react";

const tabs = [
  { key: "profile", label: "Profile", icon: User },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "billing", label: "Billing", icon: CreditCard },
  { key: "security", label: "Security", icon: Shield },
  { key: "preferences", label: "Preferences", icon: Palette },
];

type ProfileUser = {
  firstName: string;
  lastName: string;
  email: string;
  company: string | null;
};

export default function SettingsClient({ user }: { user: ProfileUser }) {
  const [activeTab, setActiveTab] = useState("profile");
  const [saved, setSaved] = useState(false);

  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [email, setEmail] = useState(user.email);
  const [company, setCompany] = useState(user.company ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const initials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "?";

  const handleSave = () => {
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
        body: JSON.stringify({ firstName, lastName, email, company }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save profile");
      }
      setFirstName(data.user.firstName);
      setLastName(data.user.lastName);
      setEmail(data.user.email);
      setCompany(data.user.company ?? "");
      handleSave();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setProfileSaving(false);
    }
  };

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
                    <button className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-sm text-white hover:bg-white/[0.08]">
                      Change Avatar
                    </button>
                    <p className="mt-1 text-xs text-slate-500">
                      JPG, PNG or GIF. Max 2MB.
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
                  <select className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]">
                    <option>UTC (GMT+0)</option>
                    <option>EST (GMT-5)</option>
                    <option>PST (GMT-8)</option>
                    <option>CET (GMT+1)</option>
                    <option>IST (GMT+5:30)</option>
                  </select>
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

          {activeTab === "notifications" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Notification Settings
              </h2>
              <div className="space-y-4">
                {[
                  {
                    title: "Post published",
                    desc: "Get notified when a scheduled post is published",
                    enabled: true,
                  },
                  {
                    title: "Post failed",
                    desc: "Alert when a post fails to publish",
                    enabled: true,
                  },
                  {
                    title: "Weekly report",
                    desc: "Receive a weekly analytics summary email",
                    enabled: false,
                  },
                  {
                    title: "Team activity",
                    desc: "Notifications about team member actions",
                    enabled: true,
                  },
                  {
                    title: "Product updates",
                    desc: "New features and product announcements",
                    enabled: false,
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center justify-between rounded-xl border border-white/[0.04] bg-white/[0.02] p-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">{item.desc}</p>
                    </div>
                    <button
                      className={`relative h-6 w-11 rounded-full transition-colors ${
                        item.enabled ? "bg-primary-600" : "bg-white/10"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform ${
                          item.enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "billing" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Billing & Plan
              </h2>
              <div className="rounded-xl border border-primary-500/20 bg-primary-500/5 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="rounded-full bg-primary-600 px-3 py-1 text-xs font-bold text-white">
                      Pro Plan
                    </span>
                    <p className="mt-2 text-2xl font-bold text-white">
                      $39<span className="text-sm text-slate-400">/mo</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Powered by Lemon Squeezy
                    </p>
                  </div>
                  <a href="/dashboard/billing" className="rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2 text-sm font-medium text-white hover:bg-white/[0.08]">
                    Manage Billing
                  </a>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-white/[0.04] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-5 w-5 text-slate-400" />
                    <div>
                      <p className="text-sm text-white">Managed via Lemon Squeezy</p>
                      <p className="text-xs text-slate-500">Secure checkout & billing portal</p>
                    </div>
                  </div>
                  <a href="/dashboard/billing" className="text-xs text-primary-400 hover:text-primary-300">
                    View Details
                  </a>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="mb-3 text-sm font-semibold text-white">
                  Usage This Month
                </h3>
                <div className="space-y-3">
                  {[
                    { label: "Posts", used: 67, total: "Unlimited" },
                    { label: "AI Images", used: 23, total: "50" },
                    { label: "AI Videos", used: 2, total: "5" },
                    { label: "Channels", used: 6, total: "15" },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-400">{item.label}</span>
                        <span className="text-white">
                          {item.used}{" "}
                          <span className="text-slate-500">/ {item.total}</span>
                        </span>
                      </div>
                      {item.total !== "Unlimited" && (
                        <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-primary-500"
                            style={{
                              width: `${Math.min(
                                (item.used / parseInt(item.total)) * 100,
                                100
                              )}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Security Settings
              </h2>
              <div className="space-y-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Current Password
                  </label>
                  <input
                    type="password"
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    New Password
                  </label>
                  <input
                    type="password"
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40"
                  />
                </div>
                <div className="flex justify-end pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={handleSave}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 hover:bg-primary-500"
                  >
                    <Save className="h-4 w-4" />
                    Update Password
                  </button>
                </div>

                <div className="mt-6 rounded-xl border border-white/[0.06] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        Two-Factor Authentication
                      </p>
                      <p className="text-xs text-slate-500">
                        Add an extra layer of security to your account
                      </p>
                    </div>
                    <button className="rounded-lg border border-primary-500/30 bg-primary-500/10 px-3 py-1.5 text-xs font-medium text-primary-400 hover:bg-primary-500/20">
                      Enable
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.06] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        Active Sessions
                      </p>
                      <p className="text-xs text-slate-500">
                        Manage devices where you&apos;re logged in
                      </p>
                    </div>
                    <button className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-xs text-slate-400 hover:text-white">
                      View All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "preferences" && (
            <div className="glow-card p-6">
              <h2 className="mb-6 text-lg font-semibold text-white">
                Preferences
              </h2>
              <div className="space-y-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Default Posting Time
                  </label>
                  <input
                    type="time"
                    defaultValue="09:00"
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Default Platforms
                  </label>
                  <p className="mb-2 text-xs text-slate-500">
                    Pre-select these platforms when composing new posts
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["Twitter", "LinkedIn", "Instagram", "Facebook"].map(
                      (p) => (
                        <span
                          key={p}
                          className="rounded-full border border-primary-500/30 bg-primary-500/10 px-3 py-1 text-xs font-medium text-primary-400"
                        >
                          {p}
                        </span>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">
                    Language
                  </label>
                  <select className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-primary-500/40 [color-scheme:dark]">
                    <option>English</option>
                    <option>Spanish</option>
                    <option>French</option>
                    <option>German</option>
                    <option>Japanese</option>
                  </select>
                </div>

                <div className="flex justify-end pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={handleSave}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 hover:bg-primary-500"
                  >
                    <Save className="h-4 w-4" />
                    Save Preferences
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
