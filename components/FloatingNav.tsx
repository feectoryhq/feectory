"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import logo from "/public/logo.svg";

const FloatingNav = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4 md:pt-5">
      <nav
        className={`pointer-events-auto flex w-full max-w-[1100px] items-center justify-between gap-4 rounded-full border px-3 py-2 pl-5 transition-all duration-300 ${
          scrolled
            ? "border-black/[0.08] bg-white/85 shadow-[0_8px_30px_rgba(11,11,12,0.06)] backdrop-blur-xl"
            : "border-black/[0.06] bg-white/65 backdrop-blur-md"
        }`}
      >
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
        <div className="hidden items-center gap-7 text-[13px] text-[#4B4B4F] md:flex">
          <a href="#how-it-works">How it works</a>
          <a href="#library">Library</a>
          <a href="#agents">Agents</a>
          <a href="https://github.com/feectoryhq/feectory">GitHub</a>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/signin" className="whitespace-nowrap text-[13px] font-medium text-[#4B4B4F] hover:text-[#6066FA]">
            Sign in
          </Link>
          <Link
            href="#top"
            className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0B0B0C] px-4 py-2 text-[13.5px] font-medium text-white transition-transform hover:scale-[1.02]"
          >
            Join the waitlist
            <svg
              width="12"
              height="12"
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
      </nav>
    </div>
  );
};

export default FloatingNav;
