import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/DashboardShell";
import VerifyEmailBanner from "@/components/dashboard/VerifyEmailBanner";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { isFreeMode } from "@/lib/billing-mode";

/** Never throws: a lookup failure just hides the banner. */
async function isEmailUnverified(userId: number): Promise<boolean> {
  try {
    const [row] = await db.select({ v: users.emailVerifiedAt }).from(users).where(eq(users.id, userId)).limit(1);
    return !!row && row.v === null;
  } catch {
    return false;
  }
}

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard – Scheduliz",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // Redirects to /login if there is no valid session.
  const user = await requireUser();

  const displayUser = {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    plan: user.plan,
    // Free mode: don't label people with a plan tier they aren't paying for.
    planLabel: isFreeMode() ? "Early Access (Free)" : user.plan.charAt(0).toUpperCase() + user.plan.slice(1) + " Plan",
    timezone: user.timezone,
  };

  const unverified = await isEmailUnverified(user.id);

  return (
    <DashboardShell user={displayUser}>
      {unverified && <VerifyEmailBanner email={user.email} />}
      {children}
    </DashboardShell>
  );
}
