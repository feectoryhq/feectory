"use client";

import { useState, type ReactNode } from "react";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

const Container = ({ children, className = "" }: ContainerProps) => (
  <div className={`mx-auto w-full max-w-[1200px] px-6 md:px-10 ${className}`}>
    {children}
  </div>
);

interface FAQ {
  q: string;
  a: string;
}

interface FAQItemProps extends FAQ {
  open: boolean;
  onToggle: () => void;
}

const FAQS: FAQ[] = [
  {
    q: "What is Feectory?",
    a: "Feectory is an AI growth agent for mobile apps. It researches your market and competitors, identifies relevant opportunities, and helps turn them into experiments. The question it’s built to answer: what should I test next?",
  },
  {
    q: "How do I get started?",
    a: "Join the waitlist for access when the growth agent is ready. The planned starting point is simple: paste your App Store URL so Feectory can understand your app, positioning, and market.",
  },
  {
    q: "Who is it for?",
    a: "Indie developers, mobile app founders, app marketers, and growth teams who want actionable research without spending their week stitching it together. The initial focus is apps on the Apple App Store.",
  },
  {
    q: "Will Feectory run experiments for me?",
    a: "The initial focus is research, recommendations, and actionable experiment drafts: hypotheses, creative briefs, scripts, and metadata proposals. You review and run the tests. Automatic execution and learning from connected results are longer-term plans.",
  },
  {
    q: "Do I need to connect analytics or ad accounts?",
    a: "The planned starting point only needs your public App Store URL. App Store Connect, RevenueCat, analytics, and advertising account integrations are future possibilities, not currently available connections.",
  },
  {
    q: "When will it launch, and what will it cost?",
    a: "The growth agent is in development. A launch date and pricing haven’t been announced. Join the waitlist to hear when early access opens. The product examples on this page are illustrative previews.",
  },
];

const FAQItem = ({ q, a, open, onToggle }: FAQItemProps) => {
  return (
    <div className="border-b border-black/[0.08]">
      <button
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 py-5 text-left"
      >
        <span className="text-[17px] font-medium tracking-[-0.01em] text-[#0B0B0C] md:text-[19px]">
          {q}
        </span>
        <span
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/[0.08] text-[#4B4B4F] transition-transform ${
            open ? "rotate-45 bg-[#0B0B0C] text-white" : ""
          }`}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path
              d="M6 2v8M2 6h8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </button>
      <div
        className={`grid transition-all duration-300 ease-out ${
          open ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <p className="max-w-[64ch] text-[15px] leading-[1.6] text-[#4B4B4F]">
            {a}
          </p>
        </div>
      </div>
    </div>
  );
};

const FAQWaitlist = () => {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section className="py-24 md:py-32 bg-[#FAFAF7]">
      <Container>
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12 md:gap-16">
          <div className="md:col-span-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#8A8A8E]">
              FAQ
            </div>
            <h2 className="mt-3 text-[34px] font-bold leading-[1.02] tracking-[-0.035em] text-[#0B0B0C] md:text-[52px]">
              Anything else?
            </h2>
            <p className="mt-4 max-w-[36ch] text-[15px] leading-[1.55] text-[#4B4B4F]">
              Have a question about Feectory or the growth agent? Drop us a
              line.
            </p>
            <a
              href="mailto:contact@feectory.com"
              className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0B0B0C] underline decoration-black/20 underline-offset-4 hover:decoration-[#6066FA]"
            >
              email us
            </a>
          </div>
          <div className="md:col-span-8">
            {FAQS.map((f, i) => (
              <FAQItem
                key={f.q}
                q={f.q}
                a={f.a}
                open={openIdx === i}
                onToggle={() => setOpenIdx(openIdx === i ? -1 : i)}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
};

export default FAQWaitlist;
