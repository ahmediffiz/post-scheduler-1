import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Platforms from "@/components/Platforms";
import WhoIsItFor from "@/components/WhoIsItFor";
import Features from "@/components/Features";
import Pricing from "@/components/Pricing";
import Testimonials from "@/components/Testimonials";
import FAQ from "@/components/FAQ";
import CTA from "@/components/CTA";
import Footer from "@/components/Footer";

// Hero and the about page pull real user/post counts from the database —
// revalidate periodically instead of freezing them at build time.
export const revalidate = 300;

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Platforms />
        <WhoIsItFor />
        <Features />
        <Pricing />
        <Testimonials />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
