import crypto from "crypto";

const LS_API_KEY = process.env.LEMON_SQUEEZY_API_KEY || "";
const LS_STORE_ID = process.env.LEMON_SQUEEZY_STORE_ID || "";
const LS_WEBHOOK_SECRET = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET || "";
const LS_API_URL = "https://api.lemonsqueezy.com/v1";

function headers() {
  return {
    Accept: "application/vnd.api+json",
    "Content-Type": "application/vnd.api+json",
    Authorization: `Bearer ${LS_API_KEY}`,
  };
}

/**
 * LEGACY / INACTIVE — Scheduliz billing now runs on Paddle (see paddle.ts).
 * Kept in place but off unless LEMON_SQUEEZY_ENABLED=true, so stale
 * LEMON_SQUEEZY_* keys left in an environment can't reactivate it.
 */
export function isLemonSqueezyConfigured(): boolean {
  return process.env.LEMON_SQUEEZY_ENABLED === "true" && !!LS_API_KEY && !!LS_STORE_ID;
}

/**
 * Create a checkout session that redirects the user to Lemon Squeezy
 */
export async function createCheckout(opts: {
  variantId: string;
  userId: number;
  email: string;
  redirectUrl: string;
}): Promise<string> {
  const res = await fetch(`${LS_API_URL}/checkouts`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      data: {
        type: "checkouts",
        attributes: {
          checkout_data: {
            email: opts.email,
            custom: { user_id: String(opts.userId) },
          },
          product_options: {
            redirect_url: opts.redirectUrl,
          },
        },
        relationships: {
          store: { data: { type: "stores", id: LS_STORE_ID } },
          variant: { data: { type: "variants", id: opts.variantId } },
        },
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Lemon Squeezy checkout error:", err);
    throw new Error("Failed to create checkout");
  }

  const data = await res.json();
  return data.data.attributes.url;
}

/**
 * Get a subscription by its Lemon Squeezy ID
 */
export async function getSubscription(lsSubscriptionId: string) {
  const res = await fetch(`${LS_API_URL}/subscriptions/${lsSubscriptionId}`, {
    headers: headers(),
  });

  if (!res.ok) throw new Error("Failed to fetch subscription");
  const data = await res.json();
  return data.data;
}

/**
 * Cancel a subscription
 */
export async function cancelSubscription(lsSubscriptionId: string) {
  const res = await fetch(`${LS_API_URL}/subscriptions/${lsSubscriptionId}`, {
    method: "DELETE",
    headers: headers(),
  });

  if (!res.ok) throw new Error("Failed to cancel subscription");
  return await res.json();
}

/**
 * Get the customer portal URL for self-service management
 */
export async function getCustomerPortalUrl(lsSubscriptionId: string): Promise<string> {
  const sub = await getSubscription(lsSubscriptionId);
  return sub.attributes.urls.customer_portal;
}

/**
 * Verify webhook signature from Lemon Squeezy
 */
export function verifyWebhookSignature(payload: string, signature: string): boolean {
  if (!LS_WEBHOOK_SECRET) return false;
  try {
    const hmac = crypto.createHmac("sha256", LS_WEBHOOK_SECRET).update(payload).digest("hex");
    const expected = Buffer.from(hmac);
    const received = Buffer.from(signature);
    // timingSafeEqual throws if lengths differ, so bail out first.
    if (expected.length !== received.length) return false;
    return crypto.timingSafeEqual(expected, received);
  } catch {
    return false;
  }
}
