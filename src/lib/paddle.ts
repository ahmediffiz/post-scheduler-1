import crypto from "crypto";

/**
 * Paddle Billing integration (https://developer.paddle.com).
 *
 * INACTIVE until the env vars below are set — every entry point checks
 * isPaddleConfigured() first, so nothing here runs (or throws) without keys.
 *
 * Talks to the REST API with fetch (no SDK dependency). Not yet exercised
 * against a live Paddle account — test in the Paddle sandbox before go-live.
 */

/** "sandbox" (default) or "production". Sandbox keys only work on the sandbox API. */
function paddleEnv(): "sandbox" | "production" {
  return process.env.PADDLE_ENVIRONMENT === "production" ? "production" : "sandbox";
}

function apiBase(): string {
  return paddleEnv() === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
}

/** Server API key + client-side token + webhook secret must all be present. */
export function isPaddleConfigured(): boolean {
  return (
    !!process.env.PADDLE_API_KEY &&
    !!process.env.PADDLE_CLIENT_TOKEN &&
    !!process.env.PADDLE_WEBHOOK_SECRET
  );
}

/** Public values the browser needs to initialise Paddle.js. */
export function getPaddleClientConfig() {
  return {
    clientToken: process.env.PADDLE_CLIENT_TOKEN || "",
    environment: paddleEnv(),
  };
}

async function paddleFetch<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (!process.env.PADDLE_API_KEY) throw new Error("Paddle is not configured");
  const res = await fetch(`${apiBase()}${path}`, {
    method: init?.method || "GET",
    headers: {
      Authorization: `Bearer ${process.env.PADDLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    console.error(`Paddle API ${init?.method || "GET"} ${path} failed:`, res.status, await res.text());
    throw new Error("Paddle request failed");
  }
  const json = await res.json();
  return json.data as T;
}

/**
 * Create a transaction for one recurring price. The browser then opens the
 * Paddle.js overlay with the returned transaction id. custom_data is set here
 * (server-side) so the webhook can trust which account to upgrade.
 *
 * Requires a default payment link + approved domain in
 * Paddle → Checkout → Checkout settings.
 */
export async function createCheckoutTransaction(opts: {
  priceId: string;
  userId: number;
  plan: string;
  paddleCustomerId?: string | null;
}): Promise<{ transactionId: string }> {
  const data = await paddleFetch<{ id: string }>("/transactions", {
    method: "POST",
    body: {
      items: [{ price_id: opts.priceId, quantity: 1 }],
      ...(opts.paddleCustomerId ? { customer_id: opts.paddleCustomerId } : {}),
      custom_data: { user_id: String(opts.userId), plan: opts.plan },
    },
  });
  return { transactionId: data.id };
}

/** Self-service portal (update card, view invoices, cancel) for a customer. */
export async function createCustomerPortalUrl(customerId: string, subscriptionId?: string | null): Promise<string> {
  const data = await paddleFetch<{ urls: { general: { overview: string } } }>(
    `/customers/${customerId}/portal-sessions`,
    { method: "POST", body: subscriptionId ? { subscription_ids: [subscriptionId] } : {} }
  );
  return data.urls.general.overview;
}

/** Cancel at the end of the current billing period (customer keeps access until then). */
export async function cancelPaddleSubscription(subscriptionId: string) {
  return paddleFetch(`/subscriptions/${subscriptionId}/cancel`, {
    method: "POST",
    body: { effective_from: "next_billing_period" },
  });
}

/**
 * Verify a Paddle-Signature header: "ts=<unix>;h1=<hex hmac>".
 * The signed payload is `${ts}:${rawBody}`, HMAC-SHA256 with the endpoint's
 * secret key. During secret rotation the header may carry several h1 values.
 */
export function verifyPaddleWebhook(rawBody: string, signatureHeader: string, toleranceSeconds = 300): boolean {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;

  let ts = "";
  const signatures: string[] = [];
  for (const part of signatureHeader.split(";")) {
    const [key, value] = part.split("=");
    if (key === "ts") ts = value;
    else if (key === "h1" && value) signatures.push(value);
  }
  if (!ts || signatures.length === 0) return false;

  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;

  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex"));
  return signatures.some((sig) => {
    const received = Buffer.from(sig);
    // timingSafeEqual throws on length mismatch, so compare lengths first.
    return received.length === expected.length && crypto.timingSafeEqual(expected, received);
  });
}
