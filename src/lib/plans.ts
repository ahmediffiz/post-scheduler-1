import { isFreeMode } from "@/lib/billing-mode";

export interface PlanConfig {
  name: string;
  slug: string;
  priceMonthly: number; // in cents
  priceYearly: number;  // in cents per month
  channels: number;
  postsPerMonth: number; // -1 = unlimited
  aiImages: number;
  aiVideos: number;
  teamMembers: number; // -1 = unlimited
  webhooks: number;
  apiAccess: boolean;
  features: string[];
  // Paddle price IDs (pri_...) — set via PADDLE_PRICE_<PLAN>_<MONTHLY|YEARLY> env vars
  paddlePriceIdMonthly: string;
  paddlePriceIdYearly: string;
  // Lemon Squeezy variant IDs (legacy, inactive)
  lsVariantIdMonthly: string;
  lsVariantIdYearly: string;
}

export const PLANS: Record<string, PlanConfig> = {
  starter: {
    name: "Starter",
    slug: "starter",
    priceMonthly: 900,
    priceYearly: 700,
    channels: 10,
    postsPerMonth: 200,
    aiImages: 10,
    aiVideos: 0,
    // Includes the account owner, so this allows 2 invited teammates.
    teamMembers: 3,
    webhooks: 0,
    apiAccess: false,
    paddlePriceIdMonthly: process.env.PADDLE_PRICE_STARTER_MONTHLY || "",
    paddlePriceIdYearly: process.env.PADDLE_PRICE_STARTER_YEARLY || "",
    lsVariantIdMonthly: process.env.LS_STARTER_MONTHLY_VARIANT_ID || "",
    lsVariantIdYearly: process.env.LS_STARTER_YEARLY_VARIANT_ID || "",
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
  },
  pro: {
    name: "Pro",
    slug: "pro",
    priceMonthly: 2900,
    priceYearly: 2300,
    channels: 25,
    postsPerMonth: -1,
    aiImages: 50,
    aiVideos: 5,
    teamMembers: -1,
    webhooks: 10,
    apiAccess: true,
    paddlePriceIdMonthly: process.env.PADDLE_PRICE_PRO_MONTHLY || "",
    paddlePriceIdYearly: process.env.PADDLE_PRICE_PRO_YEARLY || "",
    lsVariantIdMonthly: process.env.LS_PRO_MONTHLY_VARIANT_ID || "",
    lsVariantIdYearly: process.env.LS_PRO_YEARLY_VARIANT_ID || "",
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
  },
  business: {
    name: "Business",
    slug: "business",
    priceMonthly: 5900,
    priceYearly: 4700,
    channels: 50,
    postsPerMonth: -1,
    aiImages: 200,
    aiVideos: 30,
    teamMembers: -1,
    webhooks: -1,
    apiAccess: true,
    paddlePriceIdMonthly: process.env.PADDLE_PRICE_BUSINESS_MONTHLY || "",
    paddlePriceIdYearly: process.env.PADDLE_PRICE_BUSINESS_YEARLY || "",
    lsVariantIdMonthly: process.env.LS_BUSINESS_MONTHLY_VARIANT_ID || "",
    lsVariantIdYearly: process.env.LS_BUSINESS_YEARLY_VARIANT_ID || "",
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
  },
};

export function getPlanConfig(plan: string): PlanConfig {
  return PLANS[plan] || PLANS.starter;
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(0)}`;
}

/** Find plan by Paddle price ID */
export function getPlanByPaddlePriceId(priceId: string): PlanConfig | undefined {
  if (!priceId) return undefined;
  return Object.values(PLANS).find(
    (p) => p.paddlePriceIdMonthly === priceId || p.paddlePriceIdYearly === priceId
  );
}

/** Find plan by Lemon Squeezy variant ID (legacy) */
export function getPlanByVariantId(variantId: string): PlanConfig | undefined {
  return Object.values(PLANS).find(
    (p) => p.lsVariantIdMonthly === variantId || p.lsVariantIdYearly === variantId
  );
}

export class PlanLimitError extends Error {}

/** Throws PlanLimitError when currentUsage is already at/over the plan's limit for `metric`. */
export function assertWithinLimit(
  plan: string,
  metric: "channels" | "postsPerMonth" | "aiImages" | "aiVideos" | "teamMembers" | "webhooks",
  currentUsage: number,
  label: string
) {
  const { allowed, limit } = checkLimit(plan, metric, currentUsage);
  if (!allowed) {
    throw new PlanLimitError(
      `You've reached the ${getPlanConfig(plan).name} plan's limit of ${limit} ${label}. Upgrade your plan to add more.`
    );
  }
}

export function checkLimit(
  plan: string,
  metric: "channels" | "postsPerMonth" | "aiImages" | "aiVideos" | "teamMembers" | "webhooks",
  currentUsage: number
): { allowed: boolean; limit: number; remaining: number } {
  // Free mode (see billing-mode.ts): no plan limits are enforced.
  if (isFreeMode()) return { allowed: true, limit: -1, remaining: -1 };
  const config = getPlanConfig(plan);
  const limit = config[metric];
  if (limit === -1) return { allowed: true, limit: -1, remaining: -1 };
  return { allowed: currentUsage < limit, limit, remaining: Math.max(0, limit - currentUsage) };
}
