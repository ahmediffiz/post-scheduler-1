import { isPaddleConfigured } from "@/lib/paddle";

/**
 * Single switch between "free" and "paid" mode.
 *
 * Billing is LIVE only when BOTH are true:
 *   1. BILLING_ENABLED=true   (explicit opt-in — the one flag you flip)
 *   2. Paddle is fully configured (API key, client token, webhook secret)
 *
 * Otherwise the app runs in free mode: no paywall, no plan-limit enforcement,
 * checkout disabled, and the UI shows "Free during early access".
 *
 * Requiring Paddle to be configured too means BILLING_ENABLED=true can never
 * lock users behind limits they have no way to pay to lift.
 */
export function isBillingLive(): boolean {
  return process.env.BILLING_ENABLED === "true" && isPaddleConfigured();
}

export function isFreeMode(): boolean {
  return !isBillingLive();
}
