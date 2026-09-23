import { NextRequest, NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";

/**
 * Public contact form. Emails the message to the support inbox via Resend, with
 * the sender as Reply-To. Nothing is stored; if the email can't be sent the
 * visitor gets an error (never a false "sent").
 */

const SUPPORT_EMAIL = process.env.CONTACT_TO_EMAIL || "support@scheduliz.com";

const TOPICS: Record<string, string> = {
  support: "Technical Support",
  billing: "Billing Question",
  feature: "Feature Request",
  partnership: "Partnership Inquiry",
  other: "Other",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort per-IP throttle. In-memory, so it's per server instance (fine as
// a spam speed-bump; it isn't a hard guarantee on multi-instance/serverless).
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return false;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Collapse to a single line so user input can't inject header-ish content. */
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot filled in → pretend success, send nothing.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const name = oneLine(String(body.name ?? ""));
  const email = String(body.email ?? "").trim();
  const topic = String(body.subject ?? "");
  const message = String(body.message ?? "").replace(/\r\n/g, "\n").trim();

  if (!name || name.length > 100) {
    return NextResponse.json({ error: "Please enter your name (100 characters max)." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (!(topic in TOPICS)) {
    return NextResponse.json({ error: "Please choose a topic." }, { status: 400 });
  }
  if (message.length < 10 || message.length > 5000) {
    return NextResponse.json({ error: "Your message must be between 10 and 5,000 characters." }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many messages. Please try again later or email support@scheduliz.com." }, { status: 429 });
  }

  const label = TOPICS[topic];
  const sent = await sendEmail({
    to: SUPPORT_EMAIL,
    replyTo: email,
    subject: `[Contact] ${label} — ${name}`,
    text: `New message from the Scheduliz contact form\n\nName: ${name}\nEmail: ${email}\nTopic: ${label}\n\n${message}\n`,
    html: `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#1e293b;">
<p style="margin:0 0 12px;"><strong>New message from the Scheduliz contact form</strong></p>
<p style="margin:0 0 12px;">Name: ${esc(name)}<br>Email: ${esc(email)}<br>Topic: ${esc(label)}</p>
<p style="margin:0;white-space:pre-wrap;">${esc(message)}</p>
</div>`,
  });

  if (!sent.ok) {
    console.error("[contact] delivery failed:", sent.error);
    return NextResponse.json(
      { error: "We couldn't send your message right now. Please email support@scheduliz.com directly." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
