import { db } from "@/db";
import { referrals, users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireApiUser } from "@/lib/auth";

/** Personal referral program — tied to whoever is logged in, regardless of team role. */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const [user] = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  let referralCode = user.referralCode;
  if (!referralCode) {
    referralCode = `REF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    await db.update(users).set({ referralCode }).where(eq(users.id, auth.userId));
  }

  const refs = await db.select().from(referrals).where(eq(referrals.referrerId, auth.userId)).orderBy(desc(referrals.createdAt));

  const totalEarned = refs.reduce((s, r) => s + r.commissionCents, 0);
  const totalPaid = refs.filter(r => r.paidOut).reduce((s, r) => s + r.commissionCents, 0);
  const pending = totalEarned - totalPaid;

  return NextResponse.json({
    referralCode,
    referralLink: `https://scheduliz.com/signup?ref=${referralCode}`,
    stats: {
      totalReferrals: refs.length,
      signedUp: refs.filter(r => r.status !== "pending").length,
      subscribed: refs.filter(r => r.status === "subscribed" || r.status === "paid_out").length,
      totalEarned: `$${(totalEarned / 100).toFixed(2)}`,
      totalPaid: `$${(totalPaid / 100).toFixed(2)}`,
      pending: `$${(pending / 100).toFixed(2)}`,
    },
    referrals: refs.map(r => ({
      ...r,
      commissionFormatted: `$${(r.commissionCents / 100).toFixed(2)}`,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
