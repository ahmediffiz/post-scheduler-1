import Link from "next/link";
import AuthCard, { buttonClass, inputClass } from "@/components/auth/AuthCard";

export const metadata = { title: "Forgot Password – Scheduliz" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const { sent, error } = await searchParams;

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to reset it."
    >
      {sent && (
        <div className="mt-6 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
          If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder) — the link is valid for 1 hour.
        </div>
      )}
      {error && (
        <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">⚠️ {error}</div>
      )}
      <form action="/api/auth/forgot-password-form" method="POST" className="mt-6 space-y-5">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-300">Email address</label>
          <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={inputClass} />
        </div>
        <button type="submit" className={buttonClass}>Send reset link</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        <Link href="/login" className="font-medium text-primary-400 hover:text-primary-300">Back to log in</Link>
      </p>
    </AuthCard>
  );
}
