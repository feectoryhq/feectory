import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import logo from "/public/logo.svg";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

const Container = ({ children, className = "" }: ContainerProps) => (
  <div className={`mx-auto w-full max-w-[1200px] px-6 md:px-10 ${className}`}>
    {children}
  </div>
);

const Logo = () => (
  <Link href="#top" className="flex items-center gap-2">
    <Image
      src={logo}
      alt="Feectory logo"
      width={14}
      height={14}
      className="block"
    />
    <span className="text-[18px] font-semibold tracking-[-0.025em] text-[#0B0B0C]">
      Feectory
    </span>
  </Link>
);

const FooterWaitlist = () => {
  return (
    <footer className="border-t border-black/[0.06] bg-white pb-10 pt-16">
      <Container>
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2 md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-[34ch] text-[14px] leading-[1.55] text-[#4B4B4F]">
              Your AI growth agent for mobile apps. Built in Madrid, for
              builders everywhere.
            </p>
          </div>
          {[
            {
              h: "Product",
              l: ["How it works", "Opportunities", "Experiments"],
            },
            { h: "Get in touch", l: ["Join the waitlist", "Email us"] },
            { h: "Legal", l: ["Terms", "Privacy"] },
          ].map((c) => (
            <div key={c.h}>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#8A8A8E]">
                {c.h}
              </div>
              <ul className="mt-3 space-y-2">
                {c.l.map((item) => (
                  <li key={item}>
                    <Link
                      href={
                        item === "Terms"
                          ? "/tos"
                          : item === "Privacy"
                            ? "/privacy-policy"
                            : item === "How it works"
                              ? "#how-it-works"
                              : item === "Opportunities"
                                ? "#opportunities"
                                : item === "Experiments"
                                  ? "#experiment"
                                  : item === "Email us"
                                    ? "mailto:contact@feectory.com"
                                    : "#top"
                      }
                      className="text-[14px] text-[#4B4B4F] hover:text-[#0B0B0C]"
                    >
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col items-start justify-between gap-3 border-t border-black/[0.06] pt-6 md:flex-row md:items-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A8A8E]">
            © 2026 Feectory - feectory.com
          </p>
          <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A8A8E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6066FA]" />
              Growth agent · In development
            </span>
          </div>
        </div>

        {/* Huge wordmark */}
        <div className="mt-16 overflow-hidden">
          <div
            className="select-none text-center leading-none"
            style={{
              fontSize: "clamp(80px, 22vw, 320px)",
              fontWeight: 600,
              letterSpacing: "-0.05em",
              color: "rgba(11,11,12,0.04)",
            }}
          >
            feectory
          </div>
        </div>
      </Container>
    </footer>
  );
};

export default FooterWaitlist;
