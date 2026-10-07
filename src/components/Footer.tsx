import Image from "next/image";
import Link from "next/link";
import {
  XTwitterIcon,
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
} from "@/components/icons/SocialIcons";

const socialLinks = [
  {
    label: "X / Twitter",
    icon: XTwitterIcon,
    color: "#ffffff",
    href: process.env.NEXT_PUBLIC_TWITTER_URL || "#",
  },
  {
    label: "Facebook",
    icon: FacebookIcon,
    color: "#1877F2",
    href: process.env.NEXT_PUBLIC_FACEBOOK_URL || "#",
  },
  {
    label: "Instagram",
    icon: InstagramIcon,
    color: "#E4405F",
    href: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "#",
  },
  {
    label: "TikTok",
    icon: TikTokIcon,
    color: "#ffffff",
    href: process.env.NEXT_PUBLIC_TIKTOK_URL || "#",
  },
];

const footerLinks = {
  Product: [
    { label: "Features", href: "/#features" },
    { label: "Pricing", href: "/#pricing" },
    { label: "Platforms", href: "/#platforms" },
  ],
  Company: [
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "FAQ", href: "/#faq" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Data Deletion", href: "/data-deletion" },
  ],
};

export default function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand column */}
          <div className="lg:col-span-2">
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
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
              The all-in-one AI-powered social media scheduling platform. Plan,
              create, publish, and analyze — all in one place.
            </p>
            <div className="mt-6 flex gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] transition-all hover:border-primary-500/30 hover:bg-white/[0.06]"
                >
                  <social.icon className="h-4 w-4" style={{ color: social.color }} />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="text-sm font-semibold text-white">{title}</h4>
              <ul className="mt-4 flex flex-col gap-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-500 transition-colors hover:text-slate-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-16 border-t border-white/[0.06] pt-8 text-center">
          <p className="text-sm text-slate-600">
            © {new Date().getFullYear()} Scheduliz. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
