import {
  ArrowRight,
  Sparkles,
  Play,
  Zap,
  Globe,
  BarChart3,
} from "lucide-react";
import Link from "next/link";
import { billingCopy } from "@/lib/billing-copy";
import { isFreeMode } from "@/lib/billing-mode";
import DashboardPreview from "@/components/mockups/DashboardPreview";

// Capability-based stats — real user/post counts are still too low to be a
// meaningful marketing signal. Swap back to live counts (see @/lib/stats)
// once there's real traction to show.
const stats = [
  { value: "14+", label: "Platforms" },
  { value: "AI-Powered", label: "Content Creation" },
  { value: "24/7", label: "Scheduled Publishing" },
];

export default function Hero() {

  return (
    <section className="relative overflow-hidden pt-32 pb-20">
      {/* Background effects */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-0 left-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-600/20 blur-[120px]" />
        <div className="absolute top-40 right-0 h-[400px] w-[400px] rounded-full bg-purple-500/10 blur-[100px]" />
        <div className="absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-primary-800/15 blur-[100px]" />
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-6">
        {/* Badge */}
        <div className="flex justify-center">
          <div className="section-badge">
            <Zap className="h-3.5 w-3.5" />
            <span>AI-Powered Social Media Scheduling</span>
          </div>
        </div>

        {/* Headline */}
        <h1 className="mx-auto mt-8 max-w-4xl text-center text-5xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-6xl lg:text-7xl">
          Plan &amp; schedule your{" "}
          <span className="gradient-text">social media</span> with AI
        </h1>

        {/* Subheadline */}
        <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-relaxed text-slate-400">
          Plan, generate, and schedule posts for 14+ social media
          networks. AI-powered content creation, visual calendar, analytics, and
          team collaboration — all in one place.
        </p>

        {/* CTA Buttons */}
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link href="/signup" className="btn-primary px-8 py-4 text-base">
            <Sparkles className="h-5 w-5" />
            {billingCopy(isFreeMode()).heroButton}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#features" className="btn-secondary px-8 py-4 text-base">
            <Play className="h-4 w-4" />
            See How It Works
          </a>
        </div>

        {/* Trust line */}
        <p className="mt-6 text-center text-sm text-slate-500">
          {billingCopy(isFreeMode()).heroTrustLine}
        </p>

        {/* Stats */}
        <div className="mx-auto mt-16 grid max-w-2xl grid-cols-3 gap-6">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-3xl font-extrabold text-white">{s.value}</div>
              <div className="mt-1 text-sm text-slate-500">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Hero dashboard preview (native UI mock — no external image, never breaks on deploy) */}
        <div className="relative mx-auto mt-20 max-w-5xl">
          {/* Glow behind preview */}
          <div className="absolute inset-0 -m-4 rounded-3xl bg-gradient-to-b from-primary-600/20 to-transparent blur-2xl" />
          <div className="relative">
            <DashboardPreview variant="overview" />
            {/* Glass overlay at bottom */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 rounded-b-2xl bg-gradient-to-t from-surface to-transparent" />
          </div>
        </div>
      </div>
    </section>
  );
}
