/**
 * ALL trial / free-vs-paid marketing copy lives here — one file to edit.
 *
 * Two variants, picked automatically by the billing flag (see billing-mode.ts):
 *   - FREE_COPY   → used while billing is off (BILLING_ENABLED unset/false, or
 *                   Paddle not configured). No trial claims: the tool is just free.
 *   - TRIAL_COPY  → used once billing is live. Edit the wording here if your
 *                   paid launch differs (e.g. a different trial length).
 *
 * Pure data (no server imports) so client components can use it through
 * useBillingCopy() and server components through billingCopy(isFreeMode()).
 * No component hard-codes "free trial" / "no credit card" text anymore.
 */

export interface BillingCopy {
  /** Navbar (desktop + mobile), About page, Testimonials, final CTA button. */
  ctaButton: string;
  /** Hero primary button. */
  heroButton: string;
  /** Small line under the Hero buttons. */
  heroTrustLine: string;
  /** Small line under the final CTA button. */
  ctaTrustLine: string;
  /** Bullet on the signup page's left panel. */
  signupBullet: string;
  /** Landing-page pricing section. */
  pricingSubtitle: string;
  pricingCardButton: string;
  pricingFinePrint: string;
  /** Extra fine-print line about X (Twitter); null = don't show. */
  pricingXNote: string | null;
  /** FAQ entry about trial / free usage. */
  faqQuestion: string;
  faqAnswer: string;
}

export const FREE_COPY: BillingCopy = {
  ctaButton: "Get Started Free",
  heroButton: "Get Started Free",
  heroTrustLine: "Free during early access · All features, no card required · Setup in 2 minutes",
  ctaTrustLine: "Free during early access — all features, no card required",
  signupBullet: "Free during early access",
  pricingSubtitle:
    "Every plan includes all 12 platforms. Scheduliz is free during early access — all features, no credit card required.",
  pricingCardButton: "Free during early access",
  pricingFinePrint:
    "Early access: every feature is free for all accounts right now, with no plan limits and no credit card. Paid plans at the prices above will start later, and we'll give notice before anything is charged.",
  pricingXNote: null,
  faqQuestion: "Is Scheduliz free?",
  faqAnswer:
    "Yes — Scheduliz is currently free during early access. All features are unlocked and no credit card is required. We'll introduce paid plans later and give notice before anything is charged.",
};

export const TRIAL_COPY: BillingCopy = {
  ctaButton: "Start Free Trial",
  heroButton: "Start 14-Day Free Trial",
  heroTrustLine: "No credit card required · Cancel anytime · Setup in 2 minutes",
  ctaTrustLine: "No credit card required · 14-day free trial · Cancel anytime",
  signupBullet: "14-day free trial",
  pricingSubtitle: "Every plan includes all 12 platforms. Start with a 14-day free trial, no credit card required.",
  pricingCardButton: "Start Free Trial",
  pricingFinePrint: "Every plan starts with a 14-day free trial. $0 today, no credit card required, cancel anytime.",
  pricingXNote: "X (Twitter) posts are metered because X charges per post. X is not included in the free trial.",
  faqQuestion: "Is there a free trial?",
  faqAnswer:
    "Yes! Every plan comes with a 14-day free trial. No credit card required. You can explore all features, connect your channels, and schedule posts before deciding on a plan.",
};

export function billingCopy(freeMode: boolean): BillingCopy {
  return freeMode ? FREE_COPY : TRIAL_COPY;
}
