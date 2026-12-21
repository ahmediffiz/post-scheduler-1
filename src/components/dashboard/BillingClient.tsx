"use client";

import { useState, useEffect } from "react";
import {
  CreditCard, Check, Crown,
  Download, Copy, Users, Loader2, Gift, TrendingUp,
  FileText, Lock, Sparkles,
} from "lucide-react";
import { openPaddleCheckout } from "@/lib/paddle-client";

type Tab = "plan" | "usage" | "invoices" | "referrals";

interface UsageItem { used: number; allowed: boolean; limit: number; remaining: number; }
interface Invoice { id: number; amount: number; amountFormatted: string; currency: string; status: string; periodStart: string | null; periodEnd: string | null; paidAt: string | null; createdAt: string; }
interface Referral { id: number; referredEmail: string; status: string; commissionFormatted: string; paidOut: boolean; createdAt: string; }

const PLAN_COLORS: Record<string, string> = { starter: "from-slate-500 to-slate-600", pro: "from-primary-500 to-purple-500", business: "from-amber-500 to-orange-500" };

export default function BillingClient() {
  const [tab, setTab] = useState<Tab>("plan");
  const [subscription, setSubscription] = useState<Record<string, unknown> | null>(null);
  const [usage, setUsage] = useState<Record<string, UsageItem> | null>(null);
  const [invoicesList, setInvoicesList] = useState<Invoice[]>([]);
  const [referralData, setReferralData] = useState<Record<string, unknown> | null>(null);
  const [plans, setPlans] = useState<Record<string, unknown>[]>([]);
  // Free mode until the server says billing is live (see src/lib/billing-mode.ts).
  // Default to free so nothing paid-looking flashes while loading.
  const [billingLive, setBillingLive] = useState(false);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/billing/subscription").then(r => r.json()).then(setSubscription).catch(() => {});
    fetch("/api/billing/usage").then(r => r.json()).then(d => setUsage(d.usage)).catch(() => {});
    fetch("/api/billing/invoices").then(r => r.json()).then(setInvoicesList).catch(() => {});
    fetch("/api/billing/referrals").then(r => r.json()).then(setReferralData).catch(() => {});
    fetch("/api/billing/plans").then(r => r.json()).then(d => { setPlans(d.plans || []); setBillingLive(!!d.billingLive); }).catch(() => {});
  }, []);

  const flash = (msg: string) => { setSuccess(msg); setTimeout(() => setSuccess(""), 2500); };
  const copyText = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  const isAdmin = (subscription as Record<string, unknown>)?.isAdmin !== false;

  const changePlan = async (plan: string) => {
    if (!billingLive) return;
    setLoading(true);
    setError("");
    try {
      // Server creates the Paddle transaction (identity comes from the session);
      // the browser then opens the Paddle.js overlay with it.
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, billing: cycle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.transactionId) {
        setError(data.error || "Couldn't start checkout");
        return;
      }
      await openPaddleCheckout({
        transactionId: data.transactionId,
        clientToken: data.clientToken,
        environment: data.environment,
        // The webhook applies the plan server-side, so a hard reload is the
        // point here — a client-side transition would re-render the old plan.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        onCompleted: () => window.location.assign("/dashboard/billing?checkout=success"),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start checkout");
    } finally {
      setLoading(false);
    }
  };

  const cancelSub = async () => {
    if (!confirm("Cancel your subscription? You'll keep access until the end of the current billing period.")) return;
    setLoading(true);
    setError("");
    const res = await fetch("/api/billing/subscription", { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error || "Failed to cancel"); setLoading(false); return; }
    flash(data.message || "Cancellation requested.");
    setLoading(false);
  };

  const currentPlan = (subscription as Record<string, unknown>)?.plan as string || "starter";
  const referralCode = (referralData as Record<string, unknown>)?.referralCode as string || "";
  const referralLink = (referralData as Record<string, unknown>)?.referralLink as string || "";
  const refStats = (referralData as Record<string, unknown>)?.stats as Record<string, unknown> || {};
  const referralsList = ((referralData as Record<string, unknown>)?.referrals || []) as Referral[];

  const tabs: { key: Tab; label: string; icon: typeof CreditCard }[] = [
    { key: "plan", label: "Plan", icon: Crown },
    { key: "usage", label: "Usage", icon: TrendingUp },
    { key: "invoices", label: "Invoices", icon: FileText },
    { key: "referrals", label: "Referrals", icon: Gift },
  ];

  return (
    <div>
      {success && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm font-medium text-accent-400 shadow-lg backdrop-blur-xl">
          <Check className="h-4 w-4" /> {success}
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Billing</h1>
        <p className="mt-1 text-sm text-slate-400">Manage your plan, usage, invoices, and referrals.</p>
      </div>

      {!billingLive && (
        <div className="mb-6 rounded-xl border border-accent-500/20 bg-accent-500/5 p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-accent-400" />
            <div>
              <p className="text-sm font-semibold text-accent-400">Free during early access</p>
              <p className="mt-1 text-xs text-slate-400">
                Every feature is unlocked for your whole team at no cost, with no plan limits. Paid plans will
                launch later, and we&apos;ll give notice before anything is charged.
              </p>
            </div>
          </div>
        </div>
      )}

      {billingLive && !isAdmin && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs text-slate-400">
          <Lock className="h-3.5 w-3.5 shrink-0" /> Only team admins can change the plan or cancel the subscription. You can still view usage and invoices.
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all ${tab === t.key ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* Plan Selection */}
      {tab === "plan" && (
        <div className="space-y-6">
          {/* Current plan banner */}
          <div className={`glow-card overflow-hidden p-6 bg-gradient-to-r ${PLAN_COLORS[currentPlan] || PLAN_COLORS.starter} bg-opacity-10`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-white/60">{billingLive ? "Current Plan" : "Your Plan"}</p>
                <p className="mt-1 text-2xl font-bold text-white">
                  {billingLive ? currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1) : "Early Access — all features free"}
                </p>
              </div>
              <div className="flex gap-2">
                {isAdmin && typeof (subscription as Record<string, unknown>)?.portalUrl === "string" && (
                  <a href={(subscription as Record<string, unknown>).portalUrl as string} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10">
                    Manage billing
                  </a>
                )}
                {billingLive && isAdmin && currentPlan !== "starter" && (
                  <button onClick={cancelSub} disabled={loading} className="rounded-lg border border-red-500/20 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50">
                    Cancel Plan
                  </button>
                )}
              </div>
            </div>
          </div>

          {billingLive && (
            <div className="flex items-center gap-2">
              {(["monthly", "yearly"] as const).map((c) => (
                <button key={c} onClick={() => setCycle(c)} className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${cycle === c ? "bg-primary-600/15 text-primary-400" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
                  {c === "monthly" ? "Monthly" : "Annual (save ~20%)"}
                </button>
              ))}
            </div>
          )}

          {/* Plan cards */}
          <div className="grid gap-4 lg:grid-cols-3">
            {plans.map((p) => {
              const slug = p.slug as string;
              const isCurrent = billingLive && slug === currentPlan;
              return (
                <div key={slug} className={`glow-card p-6 ${isCurrent ? "border-primary-500/40 shadow-lg shadow-primary-500/10" : ""}`}>
                  {isCurrent && <span className="mb-3 inline-block rounded-full bg-primary-600 px-3 py-0.5 text-[10px] font-bold text-white">Current</span>}
                  <h3 className="text-xl font-bold text-white">{p.name as string}</h3>
                  <div className="mt-2">
                    <span className="text-3xl font-extrabold text-white">{(cycle === "yearly" ? p.priceYearlyFormatted : p.priceMonthlyFormatted) as string}</span>
                    <span className="text-sm text-slate-400">/mo</span>
                    <p className="mt-0.5 text-xs text-slate-500">{cycle === "yearly" ? "billed annually" : "billed monthly"}</p>
                    {!billingLive && <p className="mt-0.5 text-xs text-accent-400">Free during early access</p>}
                  </div>
                  <ul className="mt-5 space-y-2">
                    {(p.features as string[]).map((f: string) => (
                      <li key={f} className="flex items-center gap-2 text-xs text-slate-300">
                        <Check className="h-3 w-3 shrink-0 text-accent-400" /> {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => !isCurrent && changePlan(slug)}
                    disabled={isCurrent || loading || !isAdmin || !billingLive}
                    className={`mt-6 w-full rounded-xl py-2.5 text-sm font-semibold transition-all ${isCurrent || !billingLive ? "bg-white/[0.06] text-slate-500 cursor-default" : "bg-primary-600 text-white hover:bg-primary-500 shadow-lg shadow-primary-600/25 disabled:opacity-40"}`}
                  >
                    {loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : !billingLive ? "Free during early access" : isCurrent ? "Current Plan" : `Upgrade to ${p.name as string}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Usage Dashboard */}
      {tab === "usage" && (
        <div className="glow-card p-6">
          <h3 className="mb-6 text-lg font-semibold text-white">Usage This Month</h3>
          <div className="space-y-5">
            {usage && Object.entries(usage).map(([key, val]) => {
              const labels: Record<string, string> = { posts: "Posts", aiImages: "AI Images", aiVideos: "AI Videos", channels: "Channels", apiCalls: "API Calls" };
              const limitLabel = val.limit === -1 ? "Unlimited" : String(val.limit);
              const pct = val.limit > 0 ? Math.min((val.used / val.limit) * 100, 100) : 0;
              const isWarning = val.limit > 0 && pct >= 80;
              return (
                <div key={key}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm text-slate-300">{labels[key] || key}</span>
                    <span className="text-sm text-white font-semibold">{val.used} <span className="text-slate-500 font-normal">/ {limitLabel}</span></span>
                  </div>
                  {val.limit > 0 && (
                    <div className="h-2 rounded-full bg-white/[0.06]">
                      <div className={`h-full rounded-full transition-all ${isWarning ? "bg-amber-500" : "bg-primary-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                  )}
                  {val.limit === -1 && <div className="h-2 rounded-full bg-accent-500/20"><div className="h-full w-full rounded-full bg-accent-500/40" /></div>}
                </div>
              );
            })}
            {!usage && <p className="py-8 text-center text-sm text-slate-500">Loading usage data...</p>}
          </div>
          <p className="mt-6 text-xs text-slate-600">Usage is shared across your whole team.</p>
        </div>
      )}

      {/* Invoices */}
      {tab === "invoices" && (
        <div className="space-y-3">
          {invoicesList.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No invoices yet. Invoices appear after your first billing cycle.</p>}
          {invoicesList.map(inv => (
            <div key={inv.id} className="glow-card flex items-center gap-4 p-5">
              <FileText className="h-5 w-5 shrink-0 text-primary-400" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white">{inv.amountFormatted} — {inv.currency.toUpperCase()}</p>
                <p className="text-[10px] text-slate-500">
                  {inv.periodStart ? `${new Date(inv.periodStart).toLocaleDateString()} — ${new Date(inv.periodEnd!).toLocaleDateString()}` : new Date(inv.createdAt).toLocaleDateString()}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${inv.status === "paid" ? "bg-accent-500/15 text-accent-400" : "bg-amber-500/15 text-amber-400"}`}>{inv.status}</span>
              <button className="text-slate-500 hover:text-white"><Download className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}

      {/* Referrals / Affiliate */}
      {tab === "referrals" && (
        <div className="space-y-6">
          {/* Referral link */}
          <div className="glow-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Gift className="h-5 w-5 text-primary-400" />
              <h3 className="text-lg font-semibold text-white">Referral Program</h3>
            </div>
            <p className="mb-4 text-sm text-slate-400">Earn 20% commission for every paying customer you refer. Share your link:</p>
            <div className="flex items-center gap-2 rounded-xl bg-black/30 px-4 py-3">
              <code className="flex-1 text-xs text-primary-400 font-mono truncate">{referralLink || "Loading..."}</code>
              <button onClick={() => copyText(referralLink)} className="shrink-0 rounded-lg bg-primary-500/20 px-3 py-1.5 text-xs font-medium text-primary-400 hover:bg-primary-500/30">
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600">Your code: <span className="font-mono text-slate-400">{referralCode}</span></p>
          </div>

          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total Referrals", value: String(refStats.totalReferrals || 0) },
              { label: "Converted", value: String(refStats.subscribed || 0) },
              { label: "Earned", value: String(refStats.totalEarned || "$0.00") },
            ].map(s => (
              <div key={s.label} className="glow-card p-4 text-center">
                <p className="text-2xl font-bold text-white">{s.value}</p>
                <p className="text-xs text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Referral list */}
          {referralsList.length > 0 && (
            <div className="glow-card p-6">
              <h3 className="mb-4 text-sm font-semibold text-white">Referral History</h3>
              <div className="space-y-2">
                {referralsList.map(r => (
                  <div key={r.id} className="flex items-center gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-3">
                    <Users className="h-4 w-4 shrink-0 text-slate-500" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white">{r.referredEmail}</p>
                      <p className="text-[10px] text-slate-600">{new Date(r.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span className="text-xs font-medium text-accent-400">{r.commissionFormatted}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${r.status === "paid_out" ? "bg-accent-500/15 text-accent-400" : r.status === "subscribed" ? "bg-blue-500/15 text-blue-400" : "bg-slate-500/15 text-slate-400"}`}>{r.status.replace("_", " ")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
