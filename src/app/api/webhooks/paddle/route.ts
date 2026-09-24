import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users, subscriptions, invoices } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { verifyPaddleWebhook } from "@/lib/paddle";
import { getPlanByPaddlePriceId } from "@/lib/plans";

/**
 * Paddle webhook handler.
 *
 * Set this URL in Paddle → Developer tools → Notifications → New destination:
 *   https://<your-domain>/api/webhooks/paddle
 * and subscribe to:
 *   subscription.created, subscription.activated, subscription.updated,
 *   subscription.past_due, subscription.paused, subscription.resumed,
 *   subscription.canceled, transaction.completed
 * then copy the destination's secret key into PADDLE_WEBHOOK_SECRET.
 *
 * Inactive (503) until PADDLE_WEBHOOK_SECRET is set. Unsigned or badly signed
 * requests are always rejected.
 *
 * Provider IDs are stored in the existing ls_* columns (no migration needed):
 *   users.lsCustomerId / lsSubscriptionId  → Paddle customer / subscription id
 *   subscriptions.lsSubscriptionId / lsOrderId / lsVariantId
 *                                          → Paddle subscription / transaction / price id
 *   invoices.lsInvoiceId                   → Paddle transaction id
 */

interface PaddleSubscriptionData {
  id: string;
  status: string;
  customer_id?: string;
  custom_data?: { user_id?: string } | null;
  items?: { price?: { id?: string } }[];
  started_at?: string | null;
  canceled_at?: string | null;
  current_billing_period?: { starts_at?: string; ends_at?: string } | null;
}

interface PaddleTransactionData {
  id: string;
  subscription_id?: string | null;
  customer_id?: string | null;
  custom_data?: { user_id?: string } | null;
  currency_code?: string;
  billed_at?: string | null;
  billing_period?: { starts_at?: string; ends_at?: string } | null;
  details?: { totals?: { grand_total?: string; total?: string } };
}

const ACCESS_STATUSES = ["active", "trialing", "past_due"]; // past_due keeps access while Paddle retries payment

const toDate = (v?: string | null) => (v ? new Date(v) : null);

/** Find the user a subscription/transaction belongs to. */
async function resolveUserId(data: {
  id?: string;
  subscription_id?: string | null;
  customer_id?: string | null;
  custom_data?: { user_id?: string } | null;
}, subscriptionId?: string | null): Promise<number | null> {
  const fromCustom = parseInt(data.custom_data?.user_id ?? "", 10);
  if (Number.isInteger(fromCustom)) return fromCustom;

  if (subscriptionId) {
    const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.lsSubscriptionId, subscriptionId)).limit(1);
    if (sub) return sub.userId;
  }
  if (data.customer_id) {
    const [u] = await db.select().from(users).where(eq(users.lsCustomerId, data.customer_id)).limit(1);
    if (u) return u.id;
  }
  return null;
}

async function syncSubscription(data: PaddleSubscriptionData) {
  const subId = data.id;
  const userId = await resolveUserId(data, subId);
  if (!userId) {
    console.error("[Paddle Webhook] Could not resolve user for subscription", subId);
    return;
  }

  const priceId = data.items?.[0]?.price?.id || "";
  const plan = getPlanByPaddlePriceId(priceId);
  if (!plan) {
    // Never guess a plan — an unknown price must not grant access.
    console.error("[Paddle Webhook] Unknown price id, ignoring:", priceId, "subscription", subId);
    return;
  }

  const periodStart = toDate(data.current_billing_period?.starts_at) ?? toDate(data.started_at) ?? new Date();
  const periodEnd = toDate(data.current_billing_period?.ends_at);
  const status = data.status;

  const values = {
    plan: plan.slug,
    status,
    priceMonthly: plan.priceMonthly,
    lsVariantId: priceId,
    currentPeriodStart: periodStart,
    currentPeriodEnd: periodEnd,
    canceledAt: toDate(data.canceled_at),
  };

  const [existing] = await db.select().from(subscriptions).where(eq(subscriptions.lsSubscriptionId, subId)).limit(1);
  if (existing) {
    await db.update(subscriptions).set(values).where(eq(subscriptions.id, existing.id));
  } else {
    await db.insert(subscriptions).values({ userId, lsSubscriptionId: subId, ...values });
  }

  if (ACCESS_STATUSES.includes(status)) {
    await db.update(users).set({
      plan: plan.slug,
      lsCustomerId: data.customer_id || null,
      lsSubscriptionId: subId,
      billingCycleEnd: periodEnd,
      updatedAt: new Date(),
    }).where(eq(users.id, userId));
  } else {
    // canceled / paused → back to Starter, but only if this is still the
    // user's current subscription (don't clobber a newer one).
    await db.update(users).set({ plan: "starter", updatedAt: new Date() })
      .where(and(eq(users.id, userId), eq(users.lsSubscriptionId, subId)));
  }
}

async function recordInvoice(data: PaddleTransactionData) {
  const [dupe] = await db.select().from(invoices).where(eq(invoices.lsInvoiceId, data.id)).limit(1);
  if (dupe) return; // Paddle retries deliveries

  const userId = await resolveUserId(data, data.subscription_id);
  if (!userId) {
    console.error("[Paddle Webhook] Could not resolve user for transaction", data.id);
    return;
  }

  const totals = data.details?.totals;
  await db.insert(invoices).values({
    userId,
    lsInvoiceId: data.id,
    amount: parseInt(totals?.grand_total ?? totals?.total ?? "0", 10) || 0,
    currency: (data.currency_code || "usd").toLowerCase().slice(0, 3),
    status: "paid",
    periodStart: toDate(data.billing_period?.starts_at) ?? new Date(),
    periodEnd: toDate(data.billing_period?.ends_at),
    paidAt: toDate(data.billed_at) ?? new Date(),
  });
}

export async function POST(req: NextRequest) {
  if (!process.env.PADDLE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Paddle webhooks are not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  if (!verifyPaddleWebhook(rawBody, req.headers.get("paddle-signature") || "")) {
    console.error("[Paddle Webhook] Invalid signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event_type?: string; data?: unknown };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const type = event.event_type || "";
  console.log(`[Paddle Webhook] ${type}`);

  try {
    if (type.startsWith("subscription.")) {
      await syncSubscription(event.data as PaddleSubscriptionData);
    } else if (type === "transaction.completed") {
      await recordInvoice(event.data as PaddleTransactionData);
    } else {
      console.log(`[Paddle Webhook] Unhandled event: ${type}`);
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[Paddle Webhook] Processing error:", error);
    // 500 → Paddle retries the delivery.
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
