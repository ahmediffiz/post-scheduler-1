import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy – Scheduliz",
  description: "Scheduliz Privacy Policy — how we collect, use, and protect your personal information.",
};

const sections = [
  {
    title: "1. Information We Collect",
    content: `We collect information you provide directly when you create an account, subscribe to a plan, or contact us. This includes:

• **Account Information**: Name, email address, password, and company name.
• **Social Media Credentials**: OAuth tokens for connected platforms (Twitter/X, Instagram, LinkedIn, Facebook, YouTube, TikTok, Pinterest, Reddit, Discord, Threads, Mastodon, Bluesky, Telegram, Medium). We store access tokens securely and never store your social media passwords.
• **Content Data**: Posts you create, schedule, and publish through our platform, including text, images, and videos.
• **Usage Data**: Pages visited, features used, posts scheduled, and interactions with the platform.
• **Payment Information**: When paid plans are available, billing details are processed securely by our payment provider, Paddle. We do not store credit card numbers on our servers.`,
  },
  {
    title: "2. How We Use Your Information",
    content: `We use the information we collect to:

• Provide, maintain, and improve the Scheduliz platform.
• Schedule and publish content to your connected social media accounts.
• Generate AI-powered content suggestions, hashtag recommendations, and analytics.
• Process payments and manage your subscription.
• Send you important service updates, security alerts, and support messages.
• Analyze platform usage to improve features and user experience.
• Comply with legal obligations.`,
  },
  {
    title: "3. Data Sharing",
    content: `We do not sell your personal information. We share data only with:

• **Social Media Platforms**: Your content is published to platforms you connect (e.g., Twitter, Instagram) via their official APIs.
• **Payment Provider**: Paddle (our payment provider and merchant of record) processes your billing information securely when you subscribe to a paid plan.
• **AI Provider**: Content you submit for AI generation is processed by Google Gemini. See Google's privacy policy for their data handling practices.
• **Infrastructure Providers**: We use Vercel for hosting and Supabase for database services.
• **Legal Requirements**: We may disclose information if required by law, subpoena, or court order.`,
  },
  {
    title: "4. Data Security",
    content: `We implement industry-standard security measures to protect your information:

• All data in transit is encrypted via TLS/HTTPS.
• OAuth tokens are stored encrypted in our database.
• Passwords are hashed using bcrypt with a salt factor of 12.
• API keys are stored as SHA-256 hashes — we never store raw API keys.
• We use session-based authentication with secure, HTTP-only cookies.
• Access to production systems is restricted to authorized personnel only.`,
  },
  {
    title: "5. Data Retention",
    content: `We retain your data for as long as your account is active. When you delete your account:

• Personal information is deleted within 30 days.
• Published content on social media platforms is not affected (it remains on those platforms).
• Anonymized usage analytics may be retained for platform improvement.
• Backup copies are purged within 90 days.`,
  },
  {
    title: "6. Your Rights",
    content: `Depending on your location, you may have the right to:

• **Access** your personal data we hold.
• **Correct** inaccurate or incomplete information.
• **Delete** your account and associated data.
• **Export** your data in a portable format.
• **Object** to or restrict certain processing.
• **Withdraw consent** for optional data processing.

To exercise these rights, contact us at privacy@scheduliz.com.`,
  },
  {
    title: "7. Cookies",
    content: `We use essential cookies for authentication (session cookies). We do not use third-party tracking cookies or advertising cookies. Our session cookie ("scheduliz_session") is required for the platform to function and expires after 30 days.`,
  },
  {
    title: "8. Changes to This Policy",
    content: `We may update this Privacy Policy from time to time. We will notify you of significant changes via email or an in-app notification. Your continued use of Scheduliz after changes take effect constitutes acceptance of the updated policy.`,
  },
  {
    title: "9. Contact",
    content: `For privacy-related questions or concerns, contact us at:\n\n**Email**: privacy@scheduliz.com\n**Support**: https://scheduliz.com/contact`,
  },
];

export default function PrivacyPage() {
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
        <h1 className="text-4xl font-extrabold text-white">Privacy Policy</h1>
        <p className="mt-3 text-sm text-slate-500">Last updated: August 2026</p>
        <p className="mt-6 text-base leading-relaxed text-slate-400">
          At Scheduliz, we take your privacy seriously. This Privacy Policy explains how we collect,
          use, store, and protect your personal information when you use our platform.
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
