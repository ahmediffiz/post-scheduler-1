"use client";

import { useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { getBrowserTimeZone } from "@/lib/timezone";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useBillingCopy } from "@/components/BillingCopyProvider";
import { GoogleIcon, FacebookIcon, XTwitterIcon } from "@/components/icons/SocialIcons";

const socialProviders = [
  { label: "Google", icon: GoogleIcon, color: "#4285F4", href: "/api/auth/social/google" },
  { label: "Facebook", icon: FacebookIcon, color: "#1877F2", href: "/api/auth/social/facebook" },
  { label: "X", icon: XTwitterIcon, color: "#ffffff", href: "/api/auth/social/twitter" },
];

/**
 * The time zone never changes while the page is open, so there is nothing to
 * subscribe to — this exists only to satisfy useSyncExternalStore's signature.
 * Defined at module scope so it stays referentially stable across renders.
 */
const noSubscription = () => () => {};

const features = [
  "12 social media platforms",
  "AI content generation",
  "Visual calendar scheduling",
  "Comprehensive analytics",
  "Team collaboration",
];

export default function SignupForm() {
  const billing = useBillingCopy();
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  // Detected from the browser (never guessed from country); stored on the
  // profile at signup. The zone is a client-only value, so reading it during
  // render would disagree with the server's HTML. useSyncExternalStore serves
  // "UTC" on the server and the real zone on the client, which avoids both the
  // hydration mismatch and setting state from an effect.
  const timeZone = useSyncExternalStore(noSubscription, getBrowserTimeZone, () => "UTC");
  const redirect = searchParams.get("redirect") || "/dashboard";
  const prefillEmail = searchParams.get("email") || "";

  return (
    <div className="flex min-h-screen">
      {/* Left panel */}
      <div className="relative hidden w-1/2 overflow-hidden lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-900 via-surface to-purple-900/50" />
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute top-20 right-20 h-[400px] w-[400px] rounded-full bg-primary-600/20 blur-[120px]" />
          <div className="absolute bottom-20 left-20 h-[300px] w-[300px] rounded-full bg-purple-500/15 blur-[100px]" />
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
            <Image
              src="/logo-icon.png"
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 rounded-[11px]"
              priority
            />
            <span className="text-2xl font-bold text-white">Scheduliz</span>
          </Link>
        </div>
        <div className="relative z-10 p-12">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Start growing your
            <br />
            <span className="gradient-text">social media today</span>
          </h2>
          <p className="mt-4 max-w-md text-lg text-slate-400">
            Join 50,000+ creators and marketers who trust Scheduliz to manage
            their social media presence.
          </p>
          <ul className="mt-8 space-y-3">
            {[...features, billing.signupBullet].map((f) => (
              <li key={f} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-500/20">
                  <Check className="h-3 w-3 text-accent-400" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/logo-icon.png"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 rounded-[10px]"
              />
              <span className="text-xl font-bold text-white">Scheduliz</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold text-white">Create account</h1>
            <Sparkles className="h-6 w-6 text-primary-400" />
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary-400 hover:text-primary-300">
              Log in
            </Link>
          </p>

          {error && (
            <div className="mt-6 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              ⚠️ {error}
            </div>
          )}

          {/* Native HTML form — POSTs directly to the server */}
          <form
            action="/api/auth/signup-form"
            method="POST"
            className="mt-8 space-y-5"
          >
            <input type="hidden" name="redirect" value={redirect} />
            <input type="hidden" name="timezone" value={timeZone} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="firstName" className="mb-1.5 block text-sm font-medium text-slate-300">
                  First name
                </label>
                <input id="firstName" name="firstName" type="text" required autoComplete="given-name" placeholder="John" className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 transition-all" />
              </div>
              <div>
                <label htmlFor="lastName" className="mb-1.5 block text-sm font-medium text-slate-300">
                  Last name
                </label>
                <input id="lastName" name="lastName" type="text" required autoComplete="family-name" placeholder="Doe" className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 transition-all" />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-300">
                Email address
              </label>
              <input id="email" name="email" type="email" required autoComplete="email" defaultValue={prefillEmail} placeholder="you@example.com" className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 transition-all" />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-300">
                Password
              </label>
              <input id="password" name="password" type="password" required minLength={6} autoComplete="new-password" placeholder="Min. 6 characters" className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 transition-all" />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500 active:scale-[0.98]"
            >
              Create Account
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-8 flex items-center gap-4">
            <div className="h-px flex-1 bg-white/[0.06]" />
            <span className="text-xs text-slate-600">or continue with</span>
            <div className="h-px flex-1 bg-white/[0.06]" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {socialProviders.map((p) => (
              <a key={p.label} href={p.href} className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/[0.06] hover:border-white/[0.12]">
                <p.icon className="h-4 w-4" style={{ color: p.color }} /><span className="hidden sm:inline">{p.label}</span>
              </a>
            ))}
          </div>
          <p className="mt-8 text-center text-xs text-slate-600">
            By creating an account, you agree to our <a href="#" className="text-slate-500 hover:text-slate-400">Terms</a> and <a href="#" className="text-slate-500 hover:text-slate-400">Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  );
}
