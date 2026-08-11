"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, ArrowRight } from "lucide-react";
import { GoogleIcon, FacebookIcon, XTwitterIcon } from "@/components/icons/SocialIcons";

const socialProviders = [
  { label: "Google", icon: GoogleIcon, color: "#4285F4", href: "/api/auth/social/google" },
  { label: "Facebook", icon: FacebookIcon, color: "#1877F2", href: "/api/auth/social/facebook" },
  { label: "X", icon: XTwitterIcon, color: "#ffffff", href: "/api/auth/social/twitter" },
];

export default function LoginForm() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const redirect = searchParams.get("redirect") || "/dashboard";

  // Auto-seed demo data on mount
  useEffect(() => {
    fetch("/api/seed", { method: "POST" }).catch(() => {});
  }, []);

  return (
    <div className="flex min-h-screen">
      {/* Left panel */}
      <div className="relative hidden w-1/2 overflow-hidden lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-900 via-surface to-purple-900/50" />
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute top-20 left-20 h-[400px] w-[400px] rounded-full bg-primary-600/20 blur-[120px]" />
          <div className="absolute bottom-20 right-20 h-[300px] w-[300px] rounded-full bg-purple-500/15 blur-[100px]" />
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
              backgroundSize: "60px 60px",
            }}
          />
        </div>
        <div className="relative z-10 p-12">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 shadow-lg shadow-primary-600/30">
              <CalendarDays className="h-5 w-5 text-white" />
            </div>
            <span className="text-2xl font-bold text-white">Scheduliz</span>
          </Link>
        </div>
        <div className="relative z-10 p-12">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Welcome back to your
            <br />
            <span className="gradient-text">social command center</span>
          </h2>
          <p className="mt-4 max-w-md text-lg text-slate-400">
            Schedule, create, and analyze your social media content across 20+
            platforms — all from one dashboard.
          </p>
          <div className="mt-10 flex items-center gap-4">
            <div className="flex -space-x-3">
              {["SC", "MR", "AP", "JO"].map((initials, i) => (
                <div
                  key={initials}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-surface bg-gradient-to-br from-primary-500 to-purple-500 text-xs font-bold text-white"
                  style={{ zIndex: 4 - i }}
                >
                  {initials}
                </div>
              ))}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">50,000+ users</p>
              <p className="text-xs text-slate-500">Trust Scheduliz daily</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 shadow-lg shadow-primary-600/30">
                <CalendarDays className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">Scheduliz</span>
            </Link>
          </div>

          <h1 className="text-3xl font-bold text-white">Log in</h1>
          <p className="mt-2 text-sm text-slate-400">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-medium text-primary-400 hover:text-primary-300">
              Sign up for free
            </Link>
          </p>

          {/* Demo credentials */}
          <div className="mt-6 rounded-xl border border-primary-500/20 bg-primary-500/5 px-4 py-3">
            <p className="text-xs font-medium text-primary-400">🎯 Demo Account</p>
            <p className="mt-1 text-xs text-slate-400">
              Email: <span className="font-mono text-slate-300">demo@scheduliz.com</span>
              {" · "}
              Password: <span className="font-mono text-slate-300">demo123</span>
            </p>
          </div>

          {/* Error message from server redirect */}
          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              ⚠️ {error}
            </div>
          )}

          {/*
            Native HTML form — POSTs directly to the server.
            No JavaScript fetch. No cookie issues. Works everywhere.
          */}
          <form
            action="/api/auth/login-form"
            method="POST"
            className="mt-6 space-y-5"
          >
            {/* Pass redirect path to server */}
            <input type="hidden" name="redirect" value={redirect} />

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-300">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue=""
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 transition-all"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-slate-300">
                  Password
                </label>
                <a href="#" className="text-xs text-primary-400 hover:text-primary-300">
                  Forgot password?
                </a>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 transition-all"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500 active:scale-[0.98]"
            >
              Log In
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-8 flex items-center gap-4">
            <div className="h-px flex-1 bg-white/[0.06]" />
            <span className="text-xs text-slate-600">or continue with</span>
            <div className="h-px flex-1 bg-white/[0.06]" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            {socialProviders.map((provider) => (
              <a
                key={provider.label}
                href={provider.href}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/[0.06] hover:border-white/[0.12]"
              >
                <provider.icon className="h-4 w-4" style={{ color: provider.color }} />
                <span className="hidden sm:inline">{provider.label}</span>
              </a>
            ))}
          </div>

          <p className="mt-8 text-center text-xs text-slate-600">
            By logging in, you agree to our{" "}
            <a href="#" className="text-slate-500 hover:text-slate-400">Terms</a> and{" "}
            <a href="#" className="text-slate-500 hover:text-slate-400">Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  );
}
