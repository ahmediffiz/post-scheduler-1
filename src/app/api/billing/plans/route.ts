import { NextResponse } from "next/server";
import { PLANS, formatPrice } from "@/lib/plans";
import { isBillingLive } from "@/lib/billing-mode";

export async function GET() {
  // Whitelist fields — payment-provider price/variant IDs stay server-side.
  const plans = Object.values(PLANS).map((p) => ({
    name: p.name,
    slug: p.slug,
    priceMonthly: p.priceMonthly,
    priceYearly: p.priceYearly,
    features: p.features,
    priceMonthlyFormatted: formatPrice(p.priceMonthly),
    priceYearlyFormatted: formatPrice(p.priceYearly),
  }));
  const billingLive = isBillingLive();
  return NextResponse.json({ plans, billingLive, freeMode: !billingLive });
}
