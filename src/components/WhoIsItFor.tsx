import {
  Sparkles,
  Briefcase,
  Users,
  Code2,
  Megaphone,
  Building2,
} from "lucide-react";

const personas = [
  {
    icon: Sparkles,
    title: "Content Creators",
    description:
      "Plan your posting schedule in advance and focus on creating. Let AI draft and polish your captions, hashtags, and hooks for every platform.",
    color: "from-purple-500/20 to-pink-500/20",
    borderColor: "hover:border-purple-500/30",
  },
  {
    icon: Megaphone,
    title: "Marketing Teams",
    description:
      "Coordinate campaigns across every channel. Plan, review, and schedule content as a team with approval workflows and shared calendars.",
    color: "from-blue-500/20 to-cyan-500/20",
    borderColor: "hover:border-blue-500/30",
  },
  {
    icon: Building2,
    title: "Agencies",
    description:
      "Manage multiple brands from one dashboard. Separate workspaces, client reporting, and white-label options built for scale.",
    color: "from-emerald-500/20 to-teal-500/20",
    borderColor: "hover:border-emerald-500/30",
  },
  {
    icon: Code2,
    title: "Developers",
    description:
      "Build on top of Scheduliz with our REST API, webhooks, and SDK. Create and schedule posts from your CI/CD, CMS, or any event source.",
    color: "from-orange-500/20 to-amber-500/20",
    borderColor: "hover:border-orange-500/30",
  },
  {
    icon: Users,
    title: "Small Businesses",
    description:
      "Grow your brand without hiring a social media manager. Schedule a week of content in minutes and track what's working.",
    color: "from-rose-500/20 to-red-500/20",
    borderColor: "hover:border-rose-500/30",
  },
  {
    icon: Briefcase,
    title: "Freelancers",
    description:
      "Handle multiple client accounts effortlessly. Cross-post, recycle evergreen content, and deliver analytics reports in one click.",
    color: "from-indigo-500/20 to-violet-500/20",
    borderColor: "hover:border-indigo-500/30",
  },
];

export default function WhoIsItFor() {
  return (
    <section className="relative overflow-hidden py-24">
      {/* Background glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-600/8 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="text-center">
          <div className="section-badge mx-auto">
            <span>🎯</span>
            <span>Built for everyone</span>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl">
            Who is <span className="gradient-text">Scheduliz</span> for?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-400">
            Whether you&apos;re a solo creator or an enterprise team, Scheduliz adapts
            to your workflow and scales with you.
          </p>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {personas.map((p) => (
            <div
              key={p.title}
              className={`glow-card group p-7 ${p.borderColor}`}
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${p.color}`}
              >
                <p.icon className="h-6 w-6 text-white" />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-white">
                {p.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {p.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
