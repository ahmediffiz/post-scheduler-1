import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { billingCopy } from "@/lib/billing-copy";
import { isFreeMode } from "@/lib/billing-mode";

export default function CTA() {
  return (
    <section className="relative overflow-hidden py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-primary-900/60 via-surface-card to-purple-900/40 p-12 sm:p-16 lg:p-20">
          {/* Background effects */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-0 right-0 h-[300px] w-[300px] rounded-full bg-primary-600/20 blur-[80px]" />
            <div className="absolute bottom-0 left-0 h-[300px] w-[300px] rounded-full bg-purple-500/15 blur-[80px]" />
          </div>

          <div className="relative text-center">
            <h2 className="text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
              Ready to simplify your
              <br />
              <span className="gradient-text">social media?</span>
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-lg text-slate-300">
              Join the creators, marketers, and agencies who use Scheduliz to
              plan and publish their social media content in one place.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/signup" className="btn-primary px-8 py-4 text-base">
                <Sparkles className="h-5 w-5" />
                {billingCopy(isFreeMode()).ctaButton}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="btn-secondary px-8 py-4 text-base">
                Explore Features
              </a>
            </div>

            <p className="mt-6 text-sm text-slate-500">
              {billingCopy(isFreeMode()).ctaTrustLine}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
