import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createCheckoutTransaction, getPaddleClientConfig } from "@/lib/paddle";
import { isBillingLive } from "@/lib/billing-mode";
import { PLANS } from "@/lib/plans";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

/**
 * POST /api/billing/checkout  { plan, billing: "monthly" | "yearly" }
 *
 * Creates a Paddle transaction and returns { transactionId, clientToken,
 * environment }; the browser then opens the Paddle.js overlay with it. The
 * plan governs the whole team's limits, so only a team admin can start one,
 * and it's always billed to the team owner's account.
 *
 * Inactive (503) while billing isn't live — see src/lib/billing-mode.ts.
 */
export async function POST(req: NextRequest) {
  if (!isBillingLive()) {
    return NextResponse.json(
      { error: "Checkout isn't available yet — Scheduliz is free during early access." },
      { status: 503 }
    );
  }

  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const ctx = await getTeamContext(auth.userId);
  if (ctx.role !== "admin") {
    return NextResponse.json({ error: "Only team admins can change the plan" }, { status: 403 });
  }

  const [owner] = await db.select().from(users).where(eq(users.id, ctx.ownerId)).limit(1);
  if (!owner) return NextResponse.json({ error: "Team owner not found" }, { status: 404 });

  const { plan, billing } = await req.json();
  const planConfig = typeof plan === "string" ? PLANS[plan] : undefined;
  if (!planConfig) {
    return NextResponse.json({ error: "A valid plan is required" }, { status: 400 });
  }

  const cycle = billing === "yearly" ? "YEARLY" : "MONTHLY";
  const priceId = cycle === "YEARLY" ? planConfig.paddlePriceIdYearly : planConfig.paddlePriceIdMonthly;
  if (!priceId) {
    console.error(`Paddle price ID missing: set PADDLE_PRICE_${planConfig.slug.toUpperCase()}_${cycle}`);
    return NextResponse.json({ error: "This plan isn't available for purchase yet." }, { status: 400 });
  }

  try {
    const { transactionId } = await createCheckoutTransaction({
      priceId,
      userId: owner.id,
      plan: planConfig.slug,
      // Reuse the Paddle customer only when the stored id is a Paddle one (ctm_…).
      paddleCustomerId: owner.lsCustomerId?.startsWith("ctm_") ? owner.lsCustomerId : null,
    });
    return NextResponse.json({ transactionId, ...getPaddleClientConfig() });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json({ error: "Couldn't start checkout. Please try again." }, { status: 500 });
  }
}
