import { NextResponse } from "next/server";
import { PLANS, formatPrice } from "@/lib/plans";
import { isLemonSqueezyConfigured } from "@/lib/lemonsqueezy";

export async function GET() {
  const plans = Object.values(PLANS).map((p) => ({
    ...p,
    priceMonthlyFormatted: formatPrice(p.priceMonthly),
    priceYearlyFormatted: formatPrice(p.priceYearly),
  }));
  return NextResponse.json({ plans, lemonSqueezyConfigured: isLemonSqueezyConfigured() });
}
