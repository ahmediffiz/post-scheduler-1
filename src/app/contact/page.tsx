import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Mail, MessageSquare, Clock, MapPin } from "lucide-react";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact – Scheduliz",
  description: "Get in touch with the Scheduliz team. We're here to help with questions, support, and partnerships.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-white/[0.06] bg-surface/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 shadow-lg shadow-primary-600/30">
              <CalendarDays className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">Scheduliz</span>
          </Link>
          <Link href="/" className="text-sm text-slate-400 hover:text-white">← Back to Home</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-500/20 bg-primary-500/10 px-4 py-1.5 text-xs font-medium uppercase tracking-wider text-primary-400">
            Contact Us
          </span>
          <h1 className="mt-6 text-4xl font-extrabold text-white sm:text-5xl">
            Get in <span className="gradient-text">touch</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-slate-400">
            Have a question, need support, or want to discuss a partnership? We&apos;d love to hear from you.
          </p>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-3">
          {/* Contact info cards */}
          <div className="space-y-4">
            {[
              { icon: Mail, title: "Email Us", detail: "support@scheduliz.com", sub: "We reply within 24 hours" },
              { icon: MessageSquare, title: "Live Chat", detail: "Available in-app", sub: "Mon–Fri, 9am–6pm EST" },
              { icon: Clock, title: "Response Time", detail: "< 24 hours", sub: "Priority for Pro & Business" },
            ].map((c) => (
              <div key={c.title} className="rounded-2xl border border-white/[0.08] bg-surface-card/60 p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/20 to-purple-500/20">
                    <c.icon className="h-5 w-5 text-primary-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">{c.title}</p>
                    <p className="text-sm text-slate-300">{c.detail}</p>
                    <p className="text-xs text-slate-500">{c.sub}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Contact form */}
          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-white/[0.08] bg-surface-card/60 p-8">
              <h2 className="text-lg font-semibold text-white">Send us a message</h2>
              <p className="mt-1 text-sm text-slate-500">Fill out the form and we&apos;ll get back to you shortly.</p>
              <ContactForm />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
