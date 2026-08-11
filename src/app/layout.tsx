import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scheduliz – AI-Powered Social Media Scheduling Platform",
  description:
    "Plan, generate, and schedule posts automatically to 20+ social media networks. AI-powered content creation, visual calendar, analytics, and team collaboration.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
