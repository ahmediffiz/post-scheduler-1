import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createCheckout, isLemonSqueezyConfigured } from "@/lib/lemonsqueezy";
import { getPlanConfig } from "@/lib/plans";
import { requireApiUser } from "@/lib/auth";
import { getTeamContext } from "@/lib/team";

/**
 * POST /api/billing/checkout
 * Creates a Lemon Squeezy checkout session and returns the URL. The plan
 * governs the whole team's limits, so only a team admin can start one, and
 * it's always billed to the team owner's account.
 */
export async function POST(req: NextRequest) {
  if (!isLemonSqueezyConfigured()) {
    return NextResponse.json(
      { error: "Lemon Squeezy not configured. Set LEMON_SQUEEZY_API_KEY and LEMON_SQUEEZY_STORE_ID." },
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
  if (!plan) {
    return NextResponse.json({ error: "plan is required" }, { status: 400 });
  }

  const planConfig = getPlanConfig(plan);
  const variantId = billing === "yearly" ? planConfig.lsVariantIdYearly : planConfig.lsVariantIdMonthly;

  if (!variantId) {
    return NextResponse.json(
      { error: `No Lemon Squeezy variant ID configured for ${plan} (${billing || "monthly"}). Set LS_${plan.toUpperCase()}_MONTHLY_VARIANT_ID env var.` },
      { status: 400 }
    );
  }

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const redirectUrl = `https://${host}/dashboard/billing?checkout=success`;

  try {
    const checkoutUrl = await createCheckout({
      variantId,
      userId: owner.id,
      email: owner.email,
      redirectUrl,
    });

    return NextResponse.json({ checkoutUrl });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout failed" },
      { status: 500 }
    );
  }
}
