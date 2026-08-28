import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { db } from "@/db";
import { teamInvites, workspaces } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import InviteAcceptClient from "@/components/InviteAcceptClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team Invite – Scheduliz" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite] = await db.select().from(teamInvites).where(eq(teamInvites.token, token)).limit(1);
  const workspace = invite ? (await db.select({ name: workspaces.name }).from(workspaces).where(eq(workspaces.id, invite.workspaceId)).limit(1))[0] : null;
  const user = await getCurrentUser();

  const status = !invite
    ? "not_found"
    : invite.status !== "pending"
    ? invite.status
    : new Date() > invite.expiresAt
    ? "expired"
    : "pending";

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-6 py-12">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 shadow-lg shadow-primary-600/30">
            <CalendarDays className="h-5 w-5 text-white" />
          </div>
          <span className="text-2xl font-bold text-white">Scheduliz</span>
        </Link>

        <div className="glow-card p-8">
          {status === "not_found" && (
            <>
              <h1 className="text-xl font-bold text-white">Invite not found</h1>
              <p className="mt-2 text-sm text-slate-400">This invite link is invalid.</p>
            </>
          )}
          {status === "expired" && (
            <>
              <h1 className="text-xl font-bold text-white">Invite expired</h1>
              <p className="mt-2 text-sm text-slate-400">Ask your team admin to send you a new invite.</p>
            </>
          )}
          {status === "accepted" && (
            <>
              <h1 className="text-xl font-bold text-white">Already accepted</h1>
              <p className="mt-2 text-sm text-slate-400">This invite has already been used.</p>
              <Link href="/dashboard" className="mt-6 inline-block rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-500">
                Go to Dashboard
              </Link>
            </>
          )}
          {status === "pending" && invite && (
            <>
              <h1 className="text-xl font-bold text-white">You&apos;re invited!</h1>
              <p className="mt-2 text-sm text-slate-400">
                Join <span className="font-semibold text-white">{workspace?.name || "a team"}</span> as{" "}
                <span className="font-semibold text-primary-400 capitalize">{invite.role}</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">Invited: {invite.email}</p>

              <InviteAcceptClient
                token={token}
                inviteEmail={invite.email}
                currentUserEmail={user?.email ?? null}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
