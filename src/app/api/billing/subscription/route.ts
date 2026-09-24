import { db } from "@/db";
import { users, subscriptions } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";
import { getPlanConfig } from "@/lib/plans";
import { cancelPaddleSubscription, createCustomerPortalUrl } from "@/lib/paddle";
import { isBillingLive } from "@/lib/billing-mode";

/**
 * The team's plan is the account owner's `users.plan` — every member shares
 * the same posting/channel limits, so billing is managed at that level.
 * A non-admin member sees this read-only (isAdmin: false gates the UI).
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ctx = await getTeamContext(auth.userId);
  const [user] = await db.select().from(users).where(eq(users.id, ctx.ownerId)).limit(1);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const subs = await db.select().from(subscriptions).where(eq(subscriptions.userId, ctx.ownerId)).orderBy(desc(subscriptions.createdAt)).limit(1);
  const plan = getPlanConfig(user.plan);

  // Provider IDs live in the ls_* columns; Paddle ids are prefixed ctm_ / sub_.
  let portalUrl: string | null = null;
  const paddleCustomerId = user.lsCustomerId?.startsWith("ctm_") ? user.lsCustomerId : null;
  if (isBillingLive() && paddleCustomerId && ctx.role === "admin") {
    try {
      portalUrl = await createCustomerPortalUrl(paddleCustomerId, subs[0]?.lsSubscriptionId);
    } catch { /* ignore */ }
  }

  return NextResponse.json({
    plan: user.plan,
    planConfig: plan,
    portalUrl,
    isAdmin: ctx.role === "admin",
    billingLive: isBillingLive(),
    freeMode: !isBillingLive(),
    subscription: subs[0] ? {
      ...subs[0],
      currentPeriodStart: subs[0].currentPeriodStart?.toISOString() ?? null,
      currentPeriodEnd: subs[0].currentPeriodEnd?.toISOString() ?? null,
      canceledAt: subs[0].canceledAt?.toISOString() ?? null,
      createdAt: subs[0].createdAt.toISOString(),
    } : null,
    billingCycleEnd: user.billingCycleEnd?.toISOString() ?? null,
  });
}

/**
 * Plan changes only happen through Paddle checkout (POST /api/billing/checkout)
 * and its webhook. This endpoint used to simulate an upgrade locally, which
 * would hand out paid plans for free, so it now refuses.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: isBillingLive()
        ? "Use checkout to change your plan."
        : "Plans aren't available for purchase yet — Scheduliz is free during early access.",
    },
    { status: 400 }
  );
}

/** Admin-only: cancel subscription */
export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ctx = await getTeamContext(auth.userId);
  if (ctx.role !== "admin") {
    return NextResponse.json({ error: "Only team admins can cancel the subscription" }, { status: 403 });
  }

  const subs = await db.select().from(subscriptions).where(eq(subscriptions.userId, ctx.ownerId)).orderBy(desc(subscriptions.createdAt)).limit(1);
  const paddleSubId = subs[0]?.lsSubscriptionId?.startsWith("sub_") ? subs[0].lsSubscriptionId : null;

  if (!isBillingLive() || !paddleSubId) {
    return NextResponse.json({ error: "There's no active paid subscription to cancel." }, { status: 400 });
  }

  // Cancel at the end of the paid period; the customer keeps access until then.
  // The subscription.canceled webhook downgrades the account when it takes effect.
  try {
    await cancelPaddleSubscription(paddleSubId);
  } catch (err) {
    console.error("Paddle cancel error:", err);
    return NextResponse.json({ error: "Couldn't cancel the subscription. Try again or use Manage billing." }, { status: 502 });
  }

  return NextResponse.json({
    success: true,
    message: "Your subscription will cancel at the end of the current billing period.",
  });
}
