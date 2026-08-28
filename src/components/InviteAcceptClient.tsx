"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Loader2, ArrowRight } from "lucide-react";

export default function InviteAcceptClient({
  token,
  inviteEmail,
  currentUserEmail,
}: {
  token: string;
  inviteEmail: string;
  currentUserEmail: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const redirectPath = `/invite/${token}`;
  const emailMatches = currentUserEmail?.toLowerCase() === inviteEmail.toLowerCase();

  const accept = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/team/invite/${token}/accept`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to accept invite");
        return;
      }
      router.push("/dashboard/team");
      router.refresh();
    } catch {
      setError("Failed to accept invite. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!currentUserEmail) {
    return (
      <div className="mt-6 space-y-3">
        <p className="text-xs text-slate-500">Log in or create an account with <span className="text-slate-300">{inviteEmail}</span> to accept.</p>
        <Link
          href={`/login?redirect=${encodeURIComponent(redirectPath)}`}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-500"
        >
          Log In <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href={`/signup?redirect=${encodeURIComponent(redirectPath)}&email=${encodeURIComponent(inviteEmail)}`}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.08]"
        >
          Create Account
        </Link>
      </div>
    );
  }

  if (!emailMatches) {
    return (
      <div className="mt-6 space-y-2">
        <p className="text-xs text-red-400">
          You&apos;re logged in as {currentUserEmail}, but this invite was sent to {inviteEmail}.
        </p>
        <Link href={`/login?redirect=${encodeURIComponent(redirectPath)}`} className="text-xs text-primary-400 hover:text-primary-300">
          Log in with a different account →
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6">
      {error && (
        <div className="mb-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</div>
      )}
      <button
        onClick={accept}
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-500 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        Accept Invite
      </button>
    </div>
  );
}
