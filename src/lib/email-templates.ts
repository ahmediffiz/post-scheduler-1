// Simple, table-free-ish branded HTML emails (inline styles for client compatibility).

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Layout {
  baseUrl: string;
  preheader: string;
  heading: string;
  paragraphs: string[]; // plain text; escaped here
  cta: { label: string; url: string };
  footnote: string;
}

function layout(l: Layout): string {
  const paras = l.paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">${esc(p)}</p>`)
    .join("");
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f2fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(l.preheader)}</div>
<div style="max-width:520px;margin:0 auto;padding:32px 16px;">
  <div style="text-align:center;padding-bottom:20px;">
    <img src="${l.baseUrl}/logo-icon.png" width="40" height="40" alt="" style="border-radius:10px;vertical-align:middle;">
    <span style="font-size:22px;font-weight:700;color:#1e1b4b;vertical-align:middle;margin-left:8px;">Scheduliz</span>
  </div>
  <div style="background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e7e3f5;">
    <h1 style="margin:0 0 16px;font-size:22px;color:#1e1b4b;">${esc(l.heading)}</h1>
    ${paras}
    <div style="text-align:center;margin:28px 0;">
      <a href="${l.cta.url}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:13px 28px;border-radius:12px;">${esc(l.cta.label)}</a>
    </div>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">If the button doesn't work, copy this link into your browser:<br><a href="${l.cta.url}" style="color:#7c3aed;word-break:break-all;">${l.cta.url}</a></p>
  </div>
  <p style="margin:20px 0 0;text-align:center;font-size:12px;line-height:1.5;color:#94a3b8;">${esc(l.footnote)}<br>© Scheduliz</p>
</div></body></html>`;
}

export interface Rendered { subject: string; html: string; text: string }

export function verifyEmailTemplate(o: { baseUrl: string; name: string; url: string }): Rendered {
  return {
    subject: "Verify your email for Scheduliz",
    html: layout({
      baseUrl: o.baseUrl,
      preheader: "Confirm your email address to finish setting up Scheduliz.",
      heading: `Welcome to Scheduliz, ${o.name}!`,
      paragraphs: ["Please confirm your email address so we can keep your account secure and reach you about your scheduled posts.", "This link expires in 24 hours."],
      cta: { label: "Verify email", url: o.url },
      footnote: "You received this because an account was created with this email. If that wasn't you, you can ignore this message.",
    }),
    text: `Welcome to Scheduliz, ${o.name}!\n\nVerify your email (link valid for 24 hours):\n${o.url}\n\nIf you didn't create an account, ignore this email.`,
  };
}

export function resetPasswordTemplate(o: { baseUrl: string; name: string; url: string }): Rendered {
  return {
    subject: "Reset your Scheduliz password",
    html: layout({
      baseUrl: o.baseUrl,
      preheader: "Use this link to choose a new Scheduliz password.",
      heading: "Reset your password",
      paragraphs: [`Hi ${o.name}, we received a request to reset your password.`, "Click below to choose a new one. This link expires in 1 hour and can be used once."],
      cta: { label: "Reset password", url: o.url },
      footnote: "If you didn't request this, you can safely ignore this email — your password won't change.",
    }),
    text: `Hi ${o.name},\n\nReset your Scheduliz password (link valid for 1 hour, single use):\n${o.url}\n\nIf you didn't request this, ignore this email.`,
  };
}

export function teamInviteTemplate(o: { baseUrl: string; inviter: string; role: string; url: string }): Rendered {
  return {
    subject: `${o.inviter} invited you to join their team on Scheduliz`,
    html: layout({
      baseUrl: o.baseUrl,
      preheader: `${o.inviter} invited you to collaborate on Scheduliz.`,
      heading: "You're invited to a team",
      paragraphs: [`${o.inviter} invited you to join their team on Scheduliz as ${o.role === "admin" ? "an admin" : "a member"}.`, "Accept the invite to start collaborating on social media posts. This invite expires in 7 days."],
      cta: { label: "Accept invite", url: o.url },
      footnote: "If you weren't expecting this invitation, you can ignore this email.",
    }),
    text: `${o.inviter} invited you to join their team on Scheduliz as ${o.role}.\n\nAccept the invite (valid for 7 days):\n${o.url}`,
  };
}
