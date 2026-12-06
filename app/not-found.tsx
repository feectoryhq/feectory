import type { Metadata } from "next";
import Link from "next/link";
import { Instrument_Serif } from "next/font/google";
import { Logo } from "@/components/dashboard/icons";
import { buttonClass } from "@/components/dashboard/styles";
import NotFoundGame from "@/components/NotFoundGame";

const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--font-accent", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Page not found · Feectory",
  robots: { index: false, follow: false },
};

// Shown for unknown URLs, and for pages someone isn't allowed to see (like /admin).
// A small game keeps the wrong turn fun; the links get people back.
export default function NotFound() {
  return (
    <main className={`${accent.variable} flex min-h-screen flex-col bg-white text-fc-ink`}>
      <header className="flex items-center justify-between px-6 py-5 md:px-10">
        <Link href="/" className="inline-flex items-center gap-2 text-fc-ink no-underline">
          <Logo height={22} />
          <span className="text-[17px] font-bold tracking-[-0.02em]">Feectory</span>
        </Link>
        <Link href="/" className="text-sm font-semibold text-fc-accent-ink no-underline hover:underline">
          ← Back home
        </Link>
      </header>

      <section className="mx-auto flex w-full max-w-[880px] flex-1 flex-col items-center px-5 pb-16 pt-4 text-center md:pt-10">
        <span className="mb-4 inline-flex h-7 items-center rounded-full bg-fc-accent-tint px-3 text-xs font-semibold tracking-[0.04em] text-fc-accent-ink">404</span>
        <h1 className="m-0 text-[34px] font-bold leading-[40px] tracking-[-0.03em] md:text-[52px] md:leading-[58px]">
          Oops, wrong turn.
          <br />
          <span className="font-accent text-[42px] font-normal italic tracking-[-0.01em] text-fc-accent md:text-[64px]">Quick scroll?</span>
        </h1>
        <p className="m-0 mt-3 max-w-[480px] text-[15px] leading-[22px] text-fc-muted">
          This page doesn&rsquo;t exist. While you&rsquo;re here, jump over the ads, collect likes and go viral.
        </p>

        <div className="mt-8 w-full">
          <NotFoundGame />
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <Link href="/dashboard" className={buttonClass({ variant: "primary", size: "lg" })}>
            Open the workspace
          </Link>
          <Link href="/" className={buttonClass({ variant: "secondary", size: "lg" })}>
            Go to the home page
          </Link>
        </div>
      </section>
    </main>
  );
}
