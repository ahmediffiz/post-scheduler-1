import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service – Scheduliz",
  description: "Scheduliz Terms of Service — the rules and guidelines for using our social media scheduling platform.",
};

const sections = [
  {
    title: "1. Acceptance of Terms",
    content: `By creating an account or using Scheduliz ("the Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, do not use the Service. These Terms apply to all users, including free early-access users, paying subscribers, and team members.`,
  },
  {
    title: "2. Description of Service",
    content: `Scheduliz is a cloud-based social media management platform that allows users to:

• Create, schedule, and publish posts to multiple social media platforms.
• Generate content using AI-powered tools.
• Analyze social media performance and engagement.
• Collaborate with team members on content creation and approval.
• Connect and manage social media accounts via official platform APIs.
• Access a public REST API for programmatic integrations.`,
  },
  {
    title: "3. Account Registration",
    content: `To use Scheduliz, you must create an account by providing accurate and complete information. You are responsible for:

• Maintaining the confidentiality of your login credentials.
• All activity that occurs under your account.
• Notifying us immediately of any unauthorized access.

You must be at least 18 years old (or the legal age in your jurisdiction) to use the Service. By creating an account, you represent that you meet this requirement.`,
  },
  {
    title: "4. Subscription & Billing",
    content: `Scheduliz is currently in early access and is free to use. Paid subscription plans (Starter, Pro, Business) with different feature tiers will be introduced later, and we will give notice before any charge is made. When paid plans are available:

• Payments are not currently collected during early access. When paid plans launch, billing will be handled by Paddle as Merchant of Record, and you will authorize Paddle to charge your payment method on a recurring basis. We do not store card numbers on our servers.
• Subscriptions renew automatically unless canceled before the end of the billing period.
• You can cancel, upgrade, or downgrade your plan at any time from the Billing page.
• Refunds are handled on a case-by-case basis. Contact support within 14 days of a charge for refund requests.
• We reserve the right to change pricing with 30 days' notice to existing subscribers.`,
  },
  {
    title: "5. Acceptable Use",
    content: `You agree NOT to use Scheduliz to:

• Violate any applicable law, regulation, or third-party rights.
• Publish spam, misleading content, or malicious links.
• Attempt to bypass usage limits, rate limits, or security measures.
• Use automated tools to scrape, crawl, or abuse the platform.
• Share your account credentials or API keys with unauthorized parties.
• Upload content that infringes on intellectual property rights.
• Engage in activities that harm other users or the integrity of the Service.

We reserve the right to suspend or terminate accounts that violate these rules.`,
  },
  {
    title: "6. Content Ownership",
    content: `You retain full ownership of all content you create, upload, and publish through Scheduliz. By using the Service, you grant us a limited license to:

• Store, process, and display your content within the platform.
• Transmit your content to connected social media platforms for publishing.
• Process your content through AI services for content generation features.

We do not claim ownership of your content and will not use it for purposes other than providing the Service.`,
  },
  {
    title: "7. AI-Generated Content",
    content: `Scheduliz provides AI-powered content generation tools. Regarding AI-generated content:

• You are responsible for reviewing and approving all AI-generated content before publishing.
• AI outputs may not always be accurate, original, or appropriate. Use your judgment.
• AI-generated content is processed by third-party AI providers (e.g., Google Gemini). Their terms also apply.
• We do not guarantee that AI-generated content is free from factual errors or bias.`,
  },
  {
    title: "8. Third-Party Integrations",
    content: `Scheduliz connects to third-party social media platforms through their official APIs. By connecting your accounts:

• You authorize Scheduliz to act on your behalf on those platforms (posting, reading analytics, etc.).
• You agree to comply with each platform's own Terms of Service.
• We are not responsible for changes to third-party APIs that may affect functionality.
• You can disconnect any platform at any time from Settings → Connected Accounts or the Channels page. Disconnecting deletes that channel's stored access tokens. See our Data Deletion page (https://scheduliz.com/data-deletion) for details.`,
  },
  {
    title: "9. Limitation of Liability",
    content: `Scheduliz is provided "as is" without warranties of any kind. We are not liable for:

• Lost revenue, data, or profits arising from use of the Service.
• Interruptions, bugs, or downtime (though we target 99.9% uptime).
• Actions taken by connected social media platforms (e.g., account suspensions).
• Content published through the platform — you are solely responsible for your content.

Our total liability is limited to the amount you paid for the Service in the 12 months preceding the claim.`,
  },
  {
    title: "10. Termination",
    content: `You may delete your account at any time. We may suspend or terminate your account if:

• You violate these Terms or our Acceptable Use policy.
• Your subscription payment fails after multiple attempts.
• You engage in fraudulent or abusive activity.

You can delete your account yourself from Settings → Danger Zone. Upon termination, your data will be handled according to our Privacy Policy and Data Deletion page.`,
  },
  {
    title: "11. Changes to Terms",
    content: `We may update these Terms from time to time. We will notify you of material changes via email or in-app notification at least 30 days before they take effect. Your continued use of the Service after changes constitutes acceptance.`,
  },
  {
    title: "12. Governing Law",
    content: `These Terms are governed by the laws of Pakistan. Any disputes shall be resolved through binding arbitration, except where prohibited by law.`,
  },
  {
    title: "13. Contact",
    content: `Scheduliz is operated by Ahmed Faraz, an individual based in Pakistan. Contact: support@scheduliz.com.\n\n**Support**: https://scheduliz.com/contact`,
  },
];

export default function TermsPage() {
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
        <h1 className="text-4xl font-extrabold text-white">Terms of Service</h1>
        <p className="mt-3 text-sm text-slate-500">Last updated: October 2026</p>
        <p className="mt-6 text-base leading-relaxed text-slate-400">
          Please read these Terms of Service carefully before using Scheduliz. By accessing or using our
          platform, you agree to be bound by these terms.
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
