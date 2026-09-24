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
import { isFreeMode } from "@/lib/billing-mode";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Platforms />
        <WhoIsItFor />
        <Features />
        <Pricing freeMode={isFreeMode()} />
        <Testimonials />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
