/**
 * Transactional email via Resend's REST API (no SDK dependency).
 *
 * Env:
 *   RESEND_API_KEY  — required to actually send (from resend.com → API Keys)
 *   EMAIL_FROM      — e.g. "Scheduliz <no-reply@scheduliz.com>" (domain must be
 *                     verified in Resend). Falls back to Resend's sandbox sender,
 *                     which can only deliver to your own Resend account email.
 */
const FALLBACK_FROM = "Scheduliz <onboarding@resend.dev>";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Where replies go (e.g. the person who filled in the contact form). */
  replyTo?: string;
}

/** Never throws — email problems must not break the request that triggered them. */
export async function sendEmail(input: SendEmailInput): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`[email] RESEND_API_KEY not set — skipped "${input.subject}" to ${input.to}`);
    return { ok: false, error: "Email service is not configured" };
  }

  try {
    const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || FALLBACK_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`[email] Resend rejected "${input.subject}" (${res.status}): ${body}`);
      return { ok: false, error: `Email provider error (${res.status})` };
    }
    return { ok: true };
  } catch (err) {
    console.error("[email] send failed:", err);
    return { ok: false, error: "Could not reach email provider" };
  }
}
