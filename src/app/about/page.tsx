import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Sparkles, Users, Globe, BarChart3, Zap, ArrowRight } from "lucide-react";
import { getPublicStats } from "@/lib/stats";

export const metadata: Metadata = {
  title: "About – Scheduliz",
  description: "Learn about Scheduliz — the AI-powered social media scheduling platform for creators and teams.",
};

// Pulls real user/post counts from the database — revalidate periodically
// instead of freezing them at build time.
export const revalidate = 300;

const values = [
  { icon: Sparkles, title: "AI-First", description: "We integrate cutting-edge AI into every workflow — from content creation to analytics — so you can produce better content in less time." },
  { icon: Globe, title: "Multi-Platform", description: "One dashboard for 14+ social networks. Write once, adapt for each platform, and publish everywhere simultaneously." },
  { icon: Users, title: "Team-Centric", description: "Built for collaboration with workspaces, role-based permissions, approval workflows, and real-time activity tracking." },
  { icon: BarChart3, title: "Data-Driven", description: "Comprehensive analytics, sentiment analysis, and competitor tracking give you the insights to grow smarter, not harder." },
  { icon: Zap, title: "Automation", description: "RSS feeds, evergreen recycling, time slots, templates, and a public API let you put your social media on autopilot." },
  { icon: CalendarDays, title: "Visual Planning", description: "A beautiful drag-and-drop calendar, post queue, and content previews let you see your entire strategy at a glance." },
];

export default async function AboutPage() {
  const { platformCount, userCount, publishedCount } = await getPublicStats();
  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="border-b border-white/[0.06] bg-surface/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 shadow-lg shadow-primary-600/30">
              <CalendarDays className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">Scheduliz</span>
          </Link>
          <Link href="/" className="text-sm text-slate-400 hover:text-white">← Back to Home</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-20">
        {/* Hero */}
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-500/20 bg-primary-500/10 px-4 py-1.5 text-xs font-medium uppercase tracking-wider text-primary-400">
            About Us
          </span>
          <h1 className="mt-6 text-4xl font-extrabold text-white sm:text-5xl">
            We&apos;re building the future of <span className="gradient-text">social media management</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">
            Scheduliz is an AI-powered social media scheduling platform that helps creators,
            marketers, and agencies plan, create, publish, and analyze content across 14+
            social networks — all from one unified dashboard.
          </p>
        </div>

        {/* Mission */}
        <div className="mt-20 rounded-2xl border border-white/[0.08] bg-surface-card/60 p-8 sm:p-12">
          <h2 className="text-2xl font-bold text-white">Our Mission</h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            Social media shouldn&apos;t be a full-time job. We believe every creator and business
            deserves access to the same powerful tools that large enterprises use — AI content
            generation, cross-platform scheduling, deep analytics, and team collaboration — without
            the complexity or cost.
          </p>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            That&apos;s why we built Scheduliz: a single platform that replaces Buffer, Hootsuite,
            Canva, and your analytics spreadsheet. Write a post once, let AI adapt it for every
            platform, schedule it at the perfect time, and track exactly what&apos;s working — all
            without switching tabs.
          </p>
        </div>

        {/* Values */}
        <div className="mt-20">
          <h2 className="text-center text-2xl font-bold text-white">What We Stand For</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {values.map((v) => (
              <div key={v.title} className="rounded-2xl border border-white/[0.08] bg-surface-card/60 p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/20 to-purple-500/20">
                  <v.icon className="h-5 w-5 text-primary-400" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-white">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{v.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div className="mt-20 grid grid-cols-3 gap-6">
          {[
            { value: userCount.toLocaleString(), label: "Users" },
            { value: `${platformCount}+`, label: "Platforms" },
            { value: publishedCount.toLocaleString(), label: "Posts Published" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-white/[0.08] bg-surface-card/60 p-6 text-center">
              <p className="text-3xl font-extrabold text-white">{s.value}</p>
              <p className="mt-1 text-sm text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-20 text-center">
          <h2 className="text-2xl font-bold text-white">Ready to get started?</h2>
          <p className="mt-3 text-slate-400">Join the creators who schedule smarter with Scheduliz.</p>
          <Link href="/signup" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-8 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 hover:bg-primary-500">
            Start Free Trial <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
