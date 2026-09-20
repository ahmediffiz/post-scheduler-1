import { sendEmail } from "./email";
import { createAuthToken } from "./auth-tokens";
import { resetPasswordTemplate, teamInviteTemplate, verifyEmailTemplate } from "./email-templates";

const HOUR = 60 * 60 * 1000;

/** Sends the verification email. Never throws; returns whether it was sent. */
export async function sendVerificationEmail(
  user: { id: number; email: string; firstName: string },
  baseUrl: string
): Promise<boolean> {
  try {
    const token = await createAuthToken(user.id, "verify_email", 24 * HOUR);
    const tpl = verifyEmailTemplate({ baseUrl, name: user.firstName, url: `${baseUrl}/api/auth/verify-email?token=${token}` });
    return (await sendEmail({ to: user.email, ...tpl })).ok;
  } catch (err) {
    console.error("sendVerificationEmail failed:", err);
    return false;
  }
}

export async function sendPasswordResetEmail(
  user: { id: number; email: string; firstName: string },
  baseUrl: string
): Promise<boolean> {
  try {
    const token = await createAuthToken(user.id, "reset_password", HOUR);
    const tpl = resetPasswordTemplate({ baseUrl, name: user.firstName, url: `${baseUrl}/reset-password?token=${token}` });
    return (await sendEmail({ to: user.email, ...tpl })).ok;
  } catch (err) {
    console.error("sendPasswordResetEmail failed:", err);
    return false;
  }
}

export async function sendTeamInviteEmail(o: {
  to: string;
  inviter: string;
  role: string;
  inviteUrl: string;
  baseUrl: string;
}): Promise<boolean> {
  try {
    const tpl = teamInviteTemplate({ baseUrl: o.baseUrl, inviter: o.inviter, role: o.role, url: o.inviteUrl });
    return (await sendEmail({ to: o.to, ...tpl })).ok;
  } catch (err) {
    console.error("sendTeamInviteEmail failed:", err);
    return false;
  }
}
