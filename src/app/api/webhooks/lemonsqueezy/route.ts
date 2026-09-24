import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users, subscriptions, invoices } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyWebhookSignature, isLemonSqueezyConfigured } from "@/lib/lemonsqueezy";
import { getPlanByVariantId } from "@/lib/plans";

/**
 * Lemon Squeezy Webhook Handler
 * 
 * Set this URL in your Lemon Squeezy Dashboard → Settings → Webhooks:
 * https://your-domain.com/api/webhooks/lemonsqueezy
 * 
 * Subscribe to events:
 * - subscription_created
 * - subscription_updated
 * - subscription_cancelled
 * - subscription_expired
 * - order_created
 */
export async function POST(req: NextRequest) {
  // LEGACY / INACTIVE: billing runs on Paddle now (/api/webhooks/paddle).
  // Off unless the LS integration is explicitly enabled and fully configured.
  if (!isLemonSqueezyConfigured() || !process.env.LEMON_SQUEEZY_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Lemon Squeezy integration is inactive" }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-signature") || "";

  // Verify signature (always — the secret is guaranteed set above)
  if (!verifyWebhookSignature(rawBody, signature)) {
    console.error("Invalid Lemon Squeezy webhook signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventName = event.meta?.event_name;
  const customData = event.meta?.custom_data || {};
  const userId = customData.user_id ? parseInt(customData.user_id) : null;
  const attrs = event.data?.attributes || {};

  console.log(`[LS Webhook] ${eventName}`, { userId, subscriptionId: event.data?.id });

  try {
    switch (eventName) {
      case "subscription_created": {
        if (!userId) break;

        const variantId = String(attrs.variant_id);
        const plan = getPlanByVariantId(variantId);
        const planSlug = plan?.slug || "pro";

        // Update user plan
        await db.update(users).set({
          plan: planSlug,
          lsCustomerId: String(attrs.customer_id),
          lsSubscriptionId: String(event.data.id),
          billingCycleEnd: attrs.renews_at ? new Date(attrs.renews_at) : null,
          updatedAt: new Date(),
        }).where(eq(users.id, userId));

        // Create subscription record
        await db.insert(subscriptions).values({
          userId,
          plan: planSlug,
          status: attrs.status || "active",
          priceMonthly: plan?.priceMonthly || 0,
          lsSubscriptionId: String(event.data.id),
          lsOrderId: String(attrs.order_id),
          lsVariantId: variantId,
          currentPeriodStart: attrs.created_at ? new Date(attrs.created_at) : new Date(),
          currentPeriodEnd: attrs.renews_at ? new Date(attrs.renews_at) : null,
        });

        break;
      }

      case "subscription_updated": {
        const lsSubId = String(event.data.id);

        // Update subscription record
        const status = attrs.status;
        const updateData: Record<string, unknown> = { status };

        if (attrs.renews_at) updateData.currentPeriodEnd = new Date(attrs.renews_at);
        if (attrs.variant_id) {
          const newPlan = getPlanByVariantId(String(attrs.variant_id));
          if (newPlan) {
            updateData.plan = newPlan.slug;
            updateData.priceMonthly = newPlan.priceMonthly;
            // Also update user plan
            const sub = await db.select().from(subscriptions).where(eq(subscriptions.lsSubscriptionId, lsSubId)).limit(1);
            if (sub[0]) {
              await db.update(users).set({
                plan: newPlan.slug,
                billingCycleEnd: attrs.renews_at ? new Date(attrs.renews_at) : null,
                updatedAt: new Date(),
              }).where(eq(users.id, sub[0].userId));
            }
          }
        }

        await db.update(subscriptions).set(updateData).where(eq(subscriptions.lsSubscriptionId, lsSubId));
        break;
      }

      case "subscription_cancelled": {
        const lsSubId = String(event.data.id);
        await db.update(subscriptions).set({
          status: "canceled",
          canceledAt: new Date(),
        }).where(eq(subscriptions.lsSubscriptionId, lsSubId));

        // Downgrade user at period end (they keep access until then)
        const sub = await db.select().from(subscriptions).where(eq(subscriptions.lsSubscriptionId, lsSubId)).limit(1);
        if (sub[0]) {
          // Don't downgrade immediately — they paid until period end
          console.log(`[LS] Subscription ${lsSubId} canceled. Access until ${sub[0].currentPeriodEnd}`);
        }
        break;
      }

      case "subscription_expired": {
        const lsSubId = String(event.data.id);
        await db.update(subscriptions).set({ status: "expired" }).where(eq(subscriptions.lsSubscriptionId, lsSubId));

        // Now downgrade user
        const sub = await db.select().from(subscriptions).where(eq(subscriptions.lsSubscriptionId, lsSubId)).limit(1);
        if (sub[0]) {
          await db.update(users).set({ plan: "starter", updatedAt: new Date() }).where(eq(users.id, sub[0].userId));
        }
        break;
      }

      case "order_created": {
        // Create invoice record from order
        if (!userId) break;
        await db.insert(invoices).values({
          userId,
          lsInvoiceId: String(event.data.id),
          amount: attrs.total || 0,
          currency: attrs.currency || "usd",
          status: attrs.status === "paid" ? "paid" : "open",
          pdfUrl: attrs.urls?.receipt || null,
          periodStart: new Date(),
          periodEnd: attrs.first_subscription_item?.renews_at ? new Date(attrs.first_subscription_item.renews_at) : null,
          paidAt: attrs.status === "paid" ? new Date() : null,
        });
        break;
      }

      default:
        console.log(`[LS Webhook] Unhandled event: ${eventName}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[LS Webhook] Processing error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
