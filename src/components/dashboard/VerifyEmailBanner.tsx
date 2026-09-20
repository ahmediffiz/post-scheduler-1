"use client";

import { useState } from "react";

export default function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const resend = async () => {
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      const text = await res.text();
      let data: { error?: string } = {};
      try { data = text ? JSON.parse(text) : {}; } catch { /* non-JSON */ }
      if (!res.ok) throw new Error(data.error || `Could not send (status ${res.status})`);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send email");
      setState("idle");
    }
  };

  return (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
      <span>
        {state === "sent"
          ? `Verification email sent to ${email}. Check your inbox.`
          : `Please verify your email address (${email}).`}
      </span>
      {state !== "sent" && (
        <button onClick={resend} disabled={state === "sending"} className="font-semibold underline underline-offset-2 hover:text-amber-200 disabled:opacity-60">
          {state === "sending" ? "Sending…" : "Resend verification email"}
        </button>
      )}
      {error && <span className="w-full text-xs text-red-400">{error}</span>}
    </div>
  );
}
