import type { ReactNode } from "react";
import Link from "next/link";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

const Container = ({ children, className = "" }: ContainerProps) => (
  <div className={`mx-auto w-full max-w-[1200px] px-6 md:px-10 ${className}`}>
    {children}
  </div>
);

const FinalCTA = () => {
  return (
    <section className="pb-24 md:pb-32 bg-[#FAFAF7]">
      <Container>
        <div className="relative overflow-hidden rounded-[32px] bg-[#0B0B0C] px-6 py-14 text-white sm:px-10 sm:py-16 md:px-20 md:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(96,102,250,0.5) 0%, transparent 60%)",
            }}
          />
          <div className="relative mx-auto max-w-[920px] text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-white/70">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#6066FA]" />
              Your next move starts here
            </div>
            <h2 className="mx-auto mt-6 max-w-[20ch] text-balance text-[36px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[52px] md:text-[68px]">
              Your next growth experiment is already out there.
            </h2>
            <p className="mx-auto mt-6 max-w-[52ch] text-[15px] leading-[1.55] text-white/65 sm:text-[17px]">
              Let Feectory find it. Get a growth agent that brings you the
              research, the reasoning, and a plan to test.
            </p>
            <div className="mt-9 flex justify-center">
              <Link
                href="#top"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-[15px] font-medium text-[#0B0B0C] transition-transform hover:scale-[1.02]"
              >
                Join the waitlist
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 12 12"
                  fill="none"
                  className="transition-transform group-hover:translate-x-0.5"
                >
                  <path
                    d="M3 6h6m0 0L6.5 3.5M9 6l-2.5 2.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default FinalCTA;
