import type { Metadata } from "next";
import { Instrument_Serif } from "next/font/google";
import FloatingNav from "@/components/FloatingNav";
import HeroWaitlist from "@/components/HeroWaitlist";
import FAQWaitlist from "@/components/FAQWaitlist";
import FinalCTA from "@/components/FinalCTA";
import FooterWaitlist from "@/components/FooterWaitlist";
import ScrollReveal from "@/components/landing/ScrollReveal";
import {
  SourcesSection,
  ProblemSection,
  HowItWorks,
  Breakdowns,
  AssistantSection,
  Features,
} from "@/components/landing/Sections";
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
  title: "Feectory — The open-source, agentic content tool for app marketing",
  canonicalUrlRelative: "/",
  openGraph: { title: "Feectory — The open-source, agentic content tool for app marketing" },
});

export default function Home() {
  return (
    <div className={`growth-landing ${serif.variable}`}>
      <FloatingNav />
      <main>
        <HeroWaitlist />
        <SourcesSection />
        <ProblemSection />
        <HowItWorks />
        <Breakdowns />
        <AssistantSection />
        <Features />
        <FAQWaitlist />
        <FinalCTA />
      </main>
      <FooterWaitlist />
      <ScrollReveal />
    </div>
  );
}
