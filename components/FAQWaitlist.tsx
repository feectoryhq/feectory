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
    a: "An open-source, agentic content tool for app marketing. It’s a library of real ads and organic posts from consumer apps, each broken down so you can see why it works, plus collections and projects to plan your own content. Soon, your own AI agent will be able to use it too.",
  },
  {
    q: "Where does the content come from?",
    a: "Our team picks public ads and posts from TikTok, Instagram, Meta and YouTube, and writes the breakdowns. Every example credits the company behind it and links to the original post. If you own something in the library and want it removed, email us and we’ll take it down.",
  },
  {
    q: "Who is it for?",
    a: "Indie app developers, small app growth teams, and the agencies that work for them: anyone who makes content to grow a consumer app and wants to learn from what already works.",
  },
  {
    q: "How will the AI agents work?",
    a: "You’ll connect the AI you already pay for, like Claude or Codex, to Feectory. Your agent can then search the library and your collections, and draft briefs, scripts and captions from the examples you saved. This is coming soon and isn’t available yet.",
  },
  {
    q: "Is it really open source?",
    a: "Yes. The app is on GitHub under the AGPL-3.0 licence, and you can run it yourself with a sample library. The curated library of real examples is part of the hosted version at feectory.com.",
  },
  {
    q: "When can I use it, and what will it cost?",
    a: "Feectory is in an invite-only early access. Join the waitlist and we’ll email you when there’s a spot. Pricing hasn’t been announced yet.",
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
              Have a question about Feectory, or want something taken down?
              Drop us a line.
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
