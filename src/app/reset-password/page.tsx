import Link from "next/link";
import AuthCard, { buttonClass, inputClass } from "@/components/auth/AuthCard";

export const metadata = { title: "Reset Password – Scheduliz" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="Reset link missing" subtitle="This page needs the link from your reset email.">
        <p className="mt-6 text-center text-sm">
          <Link href="/forgot-password" className="font-medium text-primary-400 hover:text-primary-300">Request a new reset link</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" subtitle="Pick a password you haven't used before (min. 6 characters).">
      {error && (
        <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">⚠️ {error}</div>
      )}
      <form action="/api/auth/reset-password-form" method="POST" className="mt-6 space-y-5">
        <input type="hidden" name="token" value={token} />
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-300">New password</label>
          <input id="password" name="password" type="password" required minLength={6} autoComplete="new-password" className={inputClass} />
        </div>
        <div>
          <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium text-slate-300">Confirm password</label>
          <input id="confirm" name="confirm" type="password" required minLength={6} autoComplete="new-password" className={inputClass} />
        </div>
        <button type="submit" className={buttonClass}>Reset password</button>
      </form>
    </AuthCard>
  );
}
