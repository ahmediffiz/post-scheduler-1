import {
  CalendarDays,
  Sparkles,
  BarChart3,
  Users,
  Repeat,
  Zap,
} from "lucide-react";
import DashboardPreview from "@/components/mockups/DashboardPreview";

const features = [
  {
    badge: "Scheduling",
    icon: CalendarDays,
    title: "Seamless visual scheduling",
    description:
      "Plan your content with a beautiful drag-and-drop calendar. Schedule posts across all your channels at once, preview each platform's formatting, and never miss a posting window.",
    variant: "scheduling" as const,
    highlights: [
      "Drag-and-drop calendar view",
      "Cross-platform publishing",
      "Time zone auto-detection",
      "Queue and bulk scheduling",
    ],
  },
  {
    badge: "AI Assistant",
    icon: Sparkles,
    title: "AI-powered content creation",
    description:
      "Let our AI agent draft posts, generate images, and write hooks tailored to each platform. Chat with it to schedule posts end-to-end — from ideation to publishing.",
    variant: "ai" as const,
    highlights: [
      "AI text generation per platform",
      "AI image creation from prompts",
      "Smart hashtag suggestions",
      "Tone and brand voice matching",
    ],
  },
  {
    badge: "Analytics",
    icon: BarChart3,
    title: "Comprehensive analytics dashboard",
    description:
      "Track impressions, engagement, reach, and follower growth across every channel — all in one unified dashboard. Compare performance and optimize your strategy with data.",
    variant: "analytics" as const,
    highlights: [
      "Cross-platform analytics",
      "Engagement rate tracking",
      "Best time to post insights",
      "Exportable reports",
    ],
  },
];

const miniFeatures = [
  {
    icon: Users,
    title: "Team Collaboration",
    description:
      "Invite unlimited team members. Draft, review, approve, and publish as a team with role-based access.",
  },
  {
    icon: Repeat,
    title: "Evergreen Recycling",
    description:
      "Automatically repost your best content on a schedule. Set cadence, pick channels, and let it run.",
  },
  {
    icon: Zap,
    title: "Auto Actions",
    description:
      "Auto-like, auto-comment, and trigger actions when milestones are reached for maximum engagement.",
  },
];

export default function Features() {
  return (
    <section id="features" className="relative overflow-hidden py-24">
      <div className="pointer-events-none absolute top-0 right-0 h-[400px] w-[400px] rounded-full bg-purple-500/8 blur-[100px]" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="text-center">
          <div className="section-badge mx-auto">
            <span>⚡</span>
            <span>Features</span>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            All the tools for{" "}
            <span className="gradient-text">social media growth</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
            Everything you need to plan, create, publish, and analyze your social
            media presence — in one powerful platform.
          </p>
        </div>

        {/* Main features */}
        <div className="mt-20 flex flex-col gap-24">
          {features.map((f, idx) => (
            <div
              key={f.title}
              className={`flex flex-col items-center gap-12 lg:flex-row ${
                idx % 2 === 1 ? "lg:flex-row-reverse" : ""
              }`}
            >
              {/* Text */}
              <div className="flex-1">
                <div className="section-badge">
                  <f.icon className="h-3.5 w-3.5" />
                  <span>{f.badge}</span>
                </div>
                <h3 className="mt-5 text-2xl font-bold text-white sm:text-3xl">
                  {f.title}
                </h3>
                <p className="mt-4 text-base leading-relaxed text-slate-400">
                  {f.description}
                </p>
                <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {f.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2 text-sm text-slate-300">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-600/20 text-primary-400">
                        ✓
                      </span>
                      {h}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Dashboard preview (native UI mock — no external image, never breaks on deploy) */}
              <div className="relative flex-1">
                <div className="absolute inset-0 -m-4 rounded-3xl bg-gradient-to-br from-primary-600/10 to-transparent blur-xl" />
                <div className="relative">
                  <DashboardPreview variant={f.variant} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Mini features */}
        <div className="mt-24 grid gap-6 sm:grid-cols-3">
          {miniFeatures.map((f) => (
            <div key={f.title} className="glow-card p-7 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500/20 to-purple-500/20">
                <f.icon className="h-7 w-7 text-primary-400" />
              </div>
              <h4 className="mt-5 text-lg font-semibold text-white">
                {f.title}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
