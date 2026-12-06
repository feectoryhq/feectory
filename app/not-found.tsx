import type { Metadata } from "next";
import Link from "next/link";
import { Instrument_Serif } from "next/font/google";
import { Logo } from "@/components/dashboard/icons";
import { buttonClass } from "@/components/dashboard/styles";

const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--font-accent", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Page not found · Feectory",
  robots: { index: false, follow: false },
};

// Shown for unknown URLs, and for pages someone isn't allowed to see (like /admin).
export default function NotFound() {
  return (
    <main className={`${accent.variable} flex min-h-screen flex-col bg-white text-fc-ink`}>
      <header className="px-6 py-5 md:px-10">
        <Link href="/" className="inline-flex items-center gap-2 text-fc-ink no-underline">
          <Logo height={22} />
          <span className="text-[17px] font-bold tracking-[-0.02em]">Feectory</span>
        </Link>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
        <p aria-hidden="true" className="m-0 select-none bg-gradient-to-b from-fc-accent to-[#B9B9F0] bg-clip-text text-[128px] font-bold leading-none tracking-[-0.06em] text-transparent md:text-[200px]">
          404
        </p>
        <h1 className="m-0 mt-4 text-[32px] font-semibold leading-10 tracking-[-0.02em] md:mt-6 md:text-[44px] md:leading-[52px]">
          This page <span className="font-accent text-[40px] font-normal italic tracking-[-0.01em] text-fc-accent md:text-[54px]">doesn&rsquo;t exist</span>
        </h1>
        <p className="m-0 mt-3 max-w-[440px] text-[15px] leading-[22px] text-fc-muted">
          The link may be old, or the page may have moved. Head back to your workspace or the home page.
        </p>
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
