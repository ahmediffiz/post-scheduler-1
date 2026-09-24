"use client";

import { useState } from "react";
import { Check, Sparkles, Zap } from "lucide-react";

const plans = [
  {
    name: "Starter",
    description: "For solo creators getting started",
    monthlyPrice: 9,
    yearlyPrice: 7,
    savePercent: 22,
    features: [
      "All 14 platforms supported",
      "Connect up to 10 accounts across all platforms",
      "200 posts / month",
      "AI text generation (captions & content)",
      "Visual calendar, queue & posted history",
      "Live previews",
      "Per-platform captions & character limits",
      "Delivery alerts when a post fails",
      "Analytics",
      "Uploads: images up to 20MB, videos up to 50MB",
      "Team invites (up to 2 teammates)",
      "Email support",
    ],
    cta: "Start Free Trial",
    popular: false,
  },
  {
    name: "Pro",
    description: "For growing creators and small teams",
    monthlyPrice: 29,
    yearlyPrice: 23,
    savePercent: 21,
    features: [
      "All 14 platforms supported",
      "Connect up to 25 accounts across all platforms",
      "Unlimited posts",
      "AI text generation (captions & content)",
      "Visual calendar, queue & posted history",
      "Live previews",
      "Per-platform captions & character limits",
      "Delivery alerts when a post fails",
      "Advanced analytics",
      "Uploads: images up to 20MB, videos up to 50MB",
      "Team collaboration (unlimited members)",
      "API access + webhooks (up to 10)",
      "Priority support",
    ],
    cta: "Start Free Trial",
    popular: true,
  },
  {
    name: "Business",
    description: "For agencies and large teams",
    monthlyPrice: 59,
    yearlyPrice: 47,
    savePercent: 20,
    features: [
      "All 14 platforms supported",
      "Connect up to 50 accounts across all platforms",
      "Unlimited posts",
      "AI text generation (captions & content)",
      "Visual calendar, queue & posted history",
      "Live previews",
      "Per-platform captions & character limits",
      "Delivery alerts when a post fails",
      "Advanced analytics",
      "Uploads: images up to 20MB, videos up to 50MB",
      "Unlimited team members",
      "Full API + unlimited webhooks",
      "Content recycling (evergreen)",
      "Dedicated account manager",
    ],
    cta: "Start Free Trial",
    popular: false,
  },
];

export default function Pricing({ freeMode = true }: { freeMode?: boolean }) {
  const [annual, setAnnual] = useState(true);

  return (
    <section id="pricing" className="relative overflow-hidden py-24">
      {/* Background glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-600/8 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="text-center">
          <div className="section-badge mx-auto">
            <span>💰</span>
            <span>Pricing</span>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            Simple, transparent{" "}
            <span className="gradient-text">pricing</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
            {freeMode
              ? "Every plan includes all 14 platforms. Scheduliz is free during early access — no credit card required."
              : "Every plan includes all 14 platforms. Start with a 14-day free trial, no credit card required."}
          </p>

          {/* Toggle */}
          <div className="mt-10 flex items-center justify-center gap-4">
            <span
              className={`text-sm font-medium ${
                !annual ? "text-white" : "text-slate-500"
              }`}
            >
              Monthly
            </span>
            <button
              onClick={() => setAnnual(!annual)}
              className={`relative h-7 w-12 rounded-full transition-colors ${
                annual ? "bg-primary-600" : "bg-white/20"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-transform ${
                  annual ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
            <span
              className={`text-sm font-medium ${
                annual ? "text-white" : "text-slate-500"
              }`}
            >
              Annual
              <span className="ml-1.5 rounded-full bg-accent-500/20 px-2 py-0.5 text-xs font-bold text-accent-400">
                Save up to 22%
              </span>
            </span>
          </div>
        </div>

        {/* Plans */}
        <div className="mx-auto mt-14 grid max-w-5xl gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`glow-card relative flex flex-col p-8 ${
                plan.popular
                  ? "border-primary-500/40 shadow-lg shadow-primary-500/10 lg:scale-105"
                  : ""
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-1 text-xs font-bold text-white shadow-lg shadow-primary-600/30">
                    <Zap className="h-3 w-3" />
                    Most Popular
                  </span>
                </div>
              )}

              <div>
                <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                <p className="mt-1 text-sm text-slate-400">
                  {plan.description}
                </p>
              </div>

              <div className="mt-6">
                <span className="text-5xl font-extrabold text-white">
                  ${annual ? plan.yearlyPrice : plan.monthlyPrice}
                </span>
                <span className="ml-1 text-slate-400">/mo</span>
                <p className="mt-1 text-xs text-slate-500">
                  {annual
                    ? `billed annually ($${plan.yearlyPrice * 12}/yr) · save ${plan.savePercent}%`
                    : "billed monthly"}
                </p>
              </div>

              <ul className="mt-8 flex flex-1 flex-col gap-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
                    {f}
                  </li>
                ))}
              </ul>

              <a
                href="/signup"
                className={`mt-8 w-full text-center ${
                  plan.popular ? "btn-primary" : "btn-secondary"
                }`}
              >
                {plan.popular && <Sparkles className="h-4 w-4" />}
                {freeMode ? "Free during early access" : plan.cta}
              </a>
            </div>
          ))}
        </div>

        {/* Fine print */}
        <ul className="mx-auto mt-10 max-w-3xl list-none space-y-1.5 text-center text-xs text-slate-500">
          {freeMode ? (
            <li>
              Early access: every feature is free for all accounts right now, with no plan limits. Paid plans at the
              prices above will start later, and we&apos;ll give notice before anything is charged.
            </li>
          ) : (
            <li>
              Every plan starts with a 14-day free trial. $0 today, no credit
              card required, cancel anytime.
            </li>
          )}
          <li>
            Each connected profile or channel counts as one account, and each
            Facebook Page counts as one account.
          </li>
          <li>
            X (Twitter) posts are metered because X charges per post. X is not
            included in the free trial.
          </li>
          <li>
            Annual plans are billed once per year. Monthly plans are billed
            every month.
          </li>
        </ul>
      </div>
    </section>
  );
}
