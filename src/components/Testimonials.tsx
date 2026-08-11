import { Star } from "lucide-react";

const testimonials = [
  {
    name: "Sarah Chen",
    role: "Social Media Manager @ TechFlow",
    content:
      "Scheduliz completely transformed our workflow. What used to take 3 hours of manual posting now runs on autopilot. The AI content assistant saves us so much time crafting platform-specific copy.",
    avatar: "SC",
    color: "from-purple-500 to-pink-500",
    stars: 5,
  },
  {
    name: "Marcus Rivera",
    role: "Freelance Content Creator",
    content:
      "I manage 8 client accounts and Scheduliz makes it feel effortless. The calendar view is gorgeous, cross-posting actually works perfectly, and my clients love the analytics reports.",
    avatar: "MR",
    color: "from-blue-500 to-cyan-500",
    stars: 5,
  },
  {
    name: "Aisha Patel",
    role: "Marketing Director @ GrowthLab",
    content:
      "The AI image generation is a game changer. We create scroll-stopping visuals in seconds instead of waiting for design approvals. Our engagement rates are up 40% since switching.",
    avatar: "AP",
    color: "from-emerald-500 to-teal-500",
    stars: 5,
  },
  {
    name: "James Okonkwo",
    role: "Founder @ DevRel Agency",
    content:
      "As a developer-focused agency, the API and webhook integrations are what sold us. We've built custom automations that trigger posts from our CI pipeline. Absolutely love it.",
    avatar: "JO",
    color: "from-orange-500 to-amber-500",
    stars: 5,
  },
  {
    name: "Elena Kowalski",
    role: "CEO @ BrandSpark",
    content:
      "We switched from Buffer and Hootsuite to Scheduliz and haven't looked back. The pricing is fair, the AI features are incredibly useful, and the team collaboration tools are top-notch.",
    avatar: "EK",
    color: "from-rose-500 to-red-500",
    stars: 5,
  },
  {
    name: "Tom Zhang",
    role: "Growth Lead @ SaaS Startup",
    content:
      "Setting up our social media automation with Scheduliz took 10 minutes. The evergreen recycling feature means our best content keeps performing. Simple, powerful, and reliable.",
    avatar: "TZ",
    color: "from-indigo-500 to-violet-500",
    stars: 5,
  },
];

export default function Testimonials() {
  return (
    <section id="testimonials" className="relative overflow-hidden py-24">
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary-600/8 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="text-center">
          <div className="section-badge mx-auto">
            <span>💜</span>
            <span>Wall of Love</span>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl">
            Loved by <span className="gradient-text">thousands</span> of
            creators
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-400">
            See what our users have to say about their experience with Scheduliz.
          </p>
        </div>

        <div className="mt-16 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {testimonials.map((t) => (
            <div
              key={t.name}
              className="glow-card mb-6 break-inside-avoid p-6"
            >
              {/* Stars */}
              <div className="flex gap-1">
                {Array.from({ length: t.stars }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-4 w-4 fill-amber-400 text-amber-400"
                  />
                ))}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                &ldquo;{t.content}&rdquo;
              </p>

              <div className="mt-5 flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${t.color} text-xs font-bold text-white`}
                >
                  {t.avatar}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
