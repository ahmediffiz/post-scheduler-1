import { db } from "@/db";
import { users, subscriptions } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getPlanConfig } from "@/lib/plans";
import { cancelSubscription, getCustomerPortalUrl, isLemonSqueezyConfigured } from "@/lib/lemonsqueezy";

/** Get current subscription */
export async function GET(req: NextRequest) {
  const userId = parseInt(req.nextUrl.searchParams.get("userId") || "1");
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const subs = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).orderBy(desc(subscriptions.createdAt)).limit(1);
  const plan = getPlanConfig(user.plan);

  let portalUrl: string | null = null;
  if (isLemonSqueezyConfigured() && subs[0]?.lsSubscriptionId) {
    try {
      portalUrl = await getCustomerPortalUrl(subs[0].lsSubscriptionId);
    } catch { /* ignore */ }
  }

  return NextResponse.json({
    plan: user.plan,
    planConfig: plan,
    portalUrl,
    lemonSqueezyConfigured: isLemonSqueezyConfigured(),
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

/** Upgrade plan (local simulation when Lemon Squeezy is not configured) */
export async function POST(req: NextRequest) {
  const { userId, plan } = await req.json();
  if (!userId || !plan) return NextResponse.json({ error: "userId and plan required" }, { status: 400 });

  const planConfig = getPlanConfig(plan);
  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  await db.update(users).set({ plan, billingCycleEnd: periodEnd, updatedAt: now }).where(eq(users.id, userId));

  const [sub] = await db.insert(subscriptions).values({
    userId, plan, status: "active", priceMonthly: planConfig.priceMonthly,
    currentPeriodStart: now, currentPeriodEnd: periodEnd,
  }).returning();

  return NextResponse.json({
    success: true,
    subscription: { ...sub, currentPeriodStart: now.toISOString(), currentPeriodEnd: periodEnd.toISOString(), createdAt: sub.createdAt.toISOString() },
  });
}

/** Cancel subscription */
export async function DELETE(req: NextRequest) {
  const { userId } = await req.json();
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const subs = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).orderBy(desc(subscriptions.createdAt)).limit(1);

  // Cancel on Lemon Squeezy if connected
  if (isLemonSqueezyConfigured() && subs[0]?.lsSubscriptionId) {
    try {
      await cancelSubscription(subs[0].lsSubscriptionId);
    } catch (err) {
      console.error("LS cancel error:", err);
    }
  }

  if (subs.length) {
    await db.update(subscriptions).set({ status: "canceled", canceledAt: new Date() }).where(eq(subscriptions.id, subs[0].id));
  }
  await db.update(users).set({ plan: "starter", updatedAt: new Date() }).where(eq(users.id, userId));

  return NextResponse.json({ success: true, message: "Subscription canceled. Downgraded to Starter." });
}
