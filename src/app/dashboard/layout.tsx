import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/DashboardShell";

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
    timezone: user.timezone,
  };

  return <DashboardShell user={displayUser}>{children}</DashboardShell>;
}
