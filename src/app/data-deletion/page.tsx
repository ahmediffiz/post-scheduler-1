import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Data Deletion – Scheduliz",
  description: "How to delete your Scheduliz data, disconnect channels, and revoke Scheduliz's access on Facebook, Instagram, and Threads.",
};

const sections = [
  {
    title: "1. Disconnect a Single Channel",
    content: `Go to **Settings → Connected Accounts** and click **Disconnect** next to the account. We immediately delete that channel's access tokens and its stored Page and account identifiers. Scheduliz can no longer publish to or read from that account until you reconnect it.

To delete the channel record completely (including its name and profile picture), go to **Channels**, open the ⋯ menu on the account, and choose **Remove**.`,
  },
  {
    title: "2. Delete Your Entire Account",
    content: `Go to **Settings → Danger Zone → Delete my account**, enter your password, and type DELETE to confirm. This immediately and permanently deletes your account and all associated data: connected channels and their access tokens, posts, media, schedules, analytics, and settings. Backup copies are purged within 90 days.

• If you own a team, the team's shared posts and channels are deleted too.
• Posts already published on social platforms are not removed from those platforms.
• **Signed up with a social login?** Use **Forgot password** on the login page to set a password first, or email us (see section 4).`,
  },
  {
    title: "3. Revoke Scheduliz's Access on Meta",
    content: `You can also remove Scheduliz's access directly from your Meta accounts:

• **Facebook**: Settings & privacy → Settings → **Business integrations** (or **Apps and websites**) → select Scheduliz → **Remove**.
• **Instagram**: Settings → **Apps and websites** (Website permissions) → Active → Scheduliz → **Remove**.
• **Threads**: Settings → Account → **Website permissions** → Scheduliz → **Remove**.

Revoking access stops Scheduliz from posting immediately. To also delete the data we have already stored, use section 1 or 2, or contact us.`,
  },
  {
    title: "4. Request Deletion by Email",
    content: `Email **support@scheduliz.com** from the address on your account with the subject "Data deletion request". We will confirm the request, delete all your data within **30 days**, and email you once it's done. Backup copies are purged within 90 days.`,
  },
  {
    title: "5. Contact",
    content: `**Operator**: Ahmed Faraz, Pakistan\n**Email**: support@scheduliz.com\n**Privacy Policy**: https://scheduliz.com/privacy`,
  },
];

export default function DataDeletionPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-white/[0.06] bg-surface/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo-icon.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 rounded-[10px]"
            />
            <span className="text-xl font-bold text-white">Scheduliz</span>
          </Link>
          <Link href="/" className="text-sm text-slate-400 hover:text-white">← Back to Home</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-20">
        <h1 className="text-4xl font-extrabold text-white">Data Deletion</h1>
        <p className="mt-3 text-sm text-slate-500">Last updated: October 2026</p>
        <p className="mt-6 text-base leading-relaxed text-slate-400">
          Scheduliz is operated by Ahmed Faraz, an individual based in Pakistan. This page
          explains how to delete the data Scheduliz holds about you, including data received from
          Facebook, Instagram, and Threads.
        </p>

        <div className="mt-12 space-y-10">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="text-xl font-bold text-white">{s.title}</h2>
              <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-400">
                {s.content.split("**").map((part, i) =>
                  i % 2 === 1 ? <strong key={i} className="text-slate-300">{part}</strong> : part
                )}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
