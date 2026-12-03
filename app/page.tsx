import type { Metadata } from "next";
import { Instrument_Serif } from "next/font/google";
import FloatingNav from "@/components/FloatingNav";
import HeroWaitlist from "@/components/HeroWaitlist";
import FAQWaitlist from "@/components/FAQWaitlist";
import FinalCTA from "@/components/FinalCTA";
import FooterWaitlist from "@/components/FooterWaitlist";
import ScrollReveal from "@/components/landing/ScrollReveal";
import {
  CompetitorWorld,
  ProblemSection,
  HowItWorks,
  Opportunities,
  Experiment,
  Intelligence,
} from "@/components/landing/GrowthAgent";
import { getSEOTags } from "@/libs/seo";
import "./growth-landing.css";

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  display: "swap",
  variable: "--font-serif",
});

export const metadata: Metadata = getSEOTags({
  title: "Feectory — Your AI growth agent for mobile apps",
  canonicalUrlRelative: "/",
  openGraph: { title: "Feectory — Your AI growth agent for mobile apps" },
});

export default function Home() {
  return (
    <div className={`growth-landing ${serif.variable}`}>
      <FloatingNav />
      <main>
        <HeroWaitlist />
        <CompetitorWorld />
        <ProblemSection />
        <HowItWorks />
        <Opportunities />
        <Experiment />
        <Intelligence />
        <FAQWaitlist />
        <FinalCTA />
      </main>
      <FooterWaitlist />
      <ScrollReveal />
    </div>
  );
}
