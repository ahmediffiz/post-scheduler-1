import { ArrowRight, Rocket } from "lucide-react";
import Link from "next/link";
import { billingCopy } from "@/lib/billing-copy";
import { isFreeMode } from "@/lib/billing-mode";

export default function Testimonials() {
  return (
    <section id="testimonials" className="relative overflow-hidden py-24">
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary-600/8 blur-[120px]" />

      <div className="relative mx-auto max-w-4xl px-6 text-center">
        <div className="section-badge mx-auto">
          <Rocket className="h-3.5 w-3.5" />
          <span>Growing every day</span>
        </div>
        <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl">
          Join our <span className="gradient-text">growing community</span>
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Scheduliz is built for creators, marketers, and agencies who want to plan
          and publish their social media in one place. Start free and see what it can do for you.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link href="/signup" className="btn-primary px-8 py-4 text-base">
            {billingCopy(isFreeMode()).ctaButton}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
