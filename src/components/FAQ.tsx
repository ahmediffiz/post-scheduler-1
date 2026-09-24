"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useBillingCopy } from "@/components/BillingCopyProvider";
import type { BillingCopy } from "@/lib/billing-copy";

const buildFaqs = (c: BillingCopy) => [
  {
    q: "Can I cross-post the same content to multiple platforms at once?",
    a: "Absolutely! That's the core of Scheduliz. Write a post once, pick your channels, and Scheduliz publishes to all of them at the time you choose. Each channel gets its own preview so you can tweak copy, media, or hashtags per platform before publishing.",
  },
  {
    q: "What AI features does Scheduliz include?",
    a: "Scheduliz ships with a built-in AI assistant that can draft posts, generate images, and produce short videos — all from one interface. You can also chat with the AI to schedule a post end-to-end: 'Write me a LinkedIn post about X, make a matching image, schedule it for Tuesday at 9am.'",
  },
  {
    q: "How many team members can I invite?",
    a: "Pro and Business plans let you invite unlimited team members. We support Admin and Member roles. Admins can manage channels, billing, and team settings, while Members can draft, schedule, and review posts. Everyone works from the same calendar.",
  },
  {
    q: "Does Scheduliz have a public API?",
    a: "Yes! Every paid plan includes a REST API for creating posts, uploading media, and managing integrations. Webhooks are included from Pro and up. Combined with the public API, they let you create and schedule posts from CI, a CMS, or any event source.",
  },
  {
    q: "Can I recycle evergreen posts?",
    a: "Yes. Any published post can be set to repeat on a schedule, so your best-performing content keeps going out without you copy-pasting it. Pick the post, set the cadence (e.g., every 30 days), and choose which channels — Scheduliz re-publishes your own post at those times.",
  },
  {
    q: "What analytics does Scheduliz provide?",
    a: "Scheduliz shows per-channel and per-post analytics pulled from each network's official insights API. You'll see impressions, likes, comments, shares, reach, and engagement rate — all in one dashboard. Compare how the same post performed across different platforms.",
  },
  {
    q: c.faqQuestion,
    a: c.faqAnswer,
  },
  {
    q: "Can I manage multiple brands or clients from one account?",
    a: "Yes. On Pro and Business plans you can organize your connected accounts into customer groups, so each brand or client has its own clean workspace. Each group keeps its own channels, calendar, and analytics — perfect for agencies.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="glow-card">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 p-6 text-left"
      >
        <span className="text-sm font-semibold text-white sm:text-base">
          {q}
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      <div
        className={`overflow-hidden transition-all duration-300 ${
          open ? "max-h-96 pb-6" : "max-h-0"
        }`}
      >
        <p className="px-6 text-sm leading-relaxed text-slate-400">{a}</p>
      </div>
    </div>
  );
}

export default function FAQ() {
  const faqs = buildFaqs(useBillingCopy());
  return (
    <section id="faq" className="relative py-24">
      <div className="relative mx-auto max-w-3xl px-6">
        <div className="text-center">
          <div className="section-badge mx-auto">
            <span>❓</span>
            <span>FAQ</span>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl">
            Frequently asked{" "}
            <span className="gradient-text">questions</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-400">
            Everything you need to know about Scheduliz. Can&apos;t find the
            answer? Reach out to our support team.
          </p>
        </div>

        <div className="mt-14 flex flex-col gap-4">
          {faqs.map((faq) => (
            <FaqItem key={faq.q} q={faq.q} a={faq.a} />
          ))}
        </div>
      </div>
    </section>
  );
}
