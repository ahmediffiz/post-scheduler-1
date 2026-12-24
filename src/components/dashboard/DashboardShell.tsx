"use client";

import { useState } from "react";
import TimezoneProvider from "./TimezoneProvider";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  PenSquare,
  BarChart3,
  Share2,
  Settings,
  Menu,
  X,
  Bell,
  Search,
  ChevronDown,
  Sparkles,
  LogOut,
  User,
  HelpCircle,
  Loader2,
  ListOrdered,
  Bot,
  Zap,
  UsersRound,
  Code2,
  CreditCard,
} from "lucide-react";

const navItems = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Compose", href: "/dashboard/compose", icon: PenSquare },
  { label: "Queue", href: "/dashboard/queue", icon: ListOrdered },
  { label: "AI Assistant", href: "/dashboard/ai", icon: Bot },
  { label: "Content Tools", href: "/dashboard/automation", icon: Zap },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Team", href: "/dashboard/team", icon: UsersRound },
  { label: "Developer", href: "/dashboard/developer", icon: Code2 },
  { label: "Billing", href: "/dashboard/billing", icon: CreditCard },
  { label: "Channels", href: "/dashboard/channels", icon: Share2 },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

import { SOCIAL_ICON_MAP } from "@/components/icons/SocialIcons";
import { getPlatformConfig } from "@/components/dashboard/PlatformIcon";

interface UserInfo {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  plan: string;
  planLabel: string;
  timezone: string;
}

export default function DashboardShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: UserInfo;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      // Hard navigation on purpose: the session is gone, so every cached
      // server payload and piece of React state must go with it.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    } catch {
      setLoggingOut(false);
    }
  };

  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
  const displayName = `${user.firstName} ${user.lastName}`;
  const planLabel = user.planLabel;

  return (
    <div className="flex h-screen overflow-hidden bg-surface">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/[0.06] bg-surface-light transition-transform duration-300 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b border-white/[0.06] px-6">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Image
              src="/logo-icon.png"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded-[9px]"
              priority
            />
            <span className="text-lg font-bold text-white">Scheduliz</span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? "bg-primary-600/15 text-primary-400 shadow-sm"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <item.icon className="h-[18px] w-[18px]" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Quick compose */}
          <div className="mt-6 px-1">
            <Link
              href="/dashboard/compose"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500"
            >
              <Sparkles className="h-4 w-4" />
              New Post
            </Link>
          </div>

          {/* Connected channels mini list */}
          <div className="mt-8 px-1">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-600">
              Connected
            </p>
            <div className="space-y-1.5">
              {["twitter", "instagram", "linkedin", "facebook", "tiktok"].map(
                (p) => {
                  const iconEntry = SOCIAL_ICON_MAP[p];
                  const cfg = getPlatformConfig(p);
                  return (
                    <div
                      key={p}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-slate-500"
                    >
                      {iconEntry ? (
                        <iconEntry.icon className="h-3.5 w-3.5" style={{ color: iconEntry.color }} />
                      ) : (
                        <span className="h-3.5 w-3.5 rounded bg-slate-600" />
                      )}
                      <span>{cfg.label}</span>
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent-400" />
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </nav>

        {/* User area */}
        <div className="border-t border-white/[0.06] p-4">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-purple-500 text-xs font-bold text-white">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium text-white">{displayName}</p>
              <p className="truncate text-xs text-slate-500">{planLabel}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        {/* Top bar */}
        <header className="relative z-30 flex h-16 items-center justify-between border-b border-white/[0.06] bg-surface/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.04] hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Search */}
            <div className="hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 sm:flex">
              <Search className="h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search posts, channels..."
                className="w-48 bg-transparent text-sm text-white outline-none placeholder:text-slate-600 lg:w-64"
              />
              <kbd className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-500">
                ⌘K
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications */}
            <button className="relative rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-white">
              <Bell className="h-5 w-5" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
            </button>

            {/* Help */}
            <button className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-white">
              <HelpCircle className="h-5 w-5" />
            </button>

            {/* Profile dropdown */}
            <div className="relative z-50">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-white/[0.04]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-purple-500 text-xs font-bold text-white">
                  {initials}
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {profileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileOpen(false)}
                  />
                  <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-white/[0.08] bg-surface-card p-1.5 shadow-2xl">
                    {/* User info */}
                    <div className="mb-1.5 border-b border-white/[0.06] px-3 py-2.5">
                      <p className="text-sm font-medium text-white">{displayName}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/[0.04] hover:text-white"
                    >
                      <User className="h-4 w-4" />
                      Profile
                    </Link>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/[0.04] hover:text-white"
                    >
                      <Settings className="h-4 w-4" />
                      Settings
                    </Link>
                    <div className="my-1 border-t border-white/[0.06]" />
                    <button
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      {loggingOut ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <LogOut className="h-4 w-4" />
                      )}
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <TimezoneProvider initialTimeZone={user.timezone}>{children}</TimezoneProvider>
          </div>
        </main>
      </div>
    </div>
  );
}
