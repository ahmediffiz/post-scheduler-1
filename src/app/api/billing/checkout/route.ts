import { NextRequest, NextResponse } from "next/server";
import { createCheckout, isLemonSqueezyConfigured } from "@/lib/lemonsqueezy";
import { getPlanConfig } from "@/lib/plans";
import { getCurrentUser } from "@/lib/auth";

/**
 * POST /api/billing/checkout
 * Creates a Lemon Squeezy checkout session and returns the URL
 */
export async function POST(req: NextRequest) {
  if (!isLemonSqueezyConfigured()) {
    return NextResponse.json(
      { error: "Lemon Squeezy not configured. Set LEMON_SQUEEZY_API_KEY and LEMON_SQUEEZY_STORE_ID." },
      { status: 503 }
    );
  }

  // Identity comes from the session, never from the request body.
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
      userId: user.id,
      email: user.email,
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
