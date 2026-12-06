import type { Metadata } from "next";
import { Instrument_Serif } from "next/font/google";
import NotFoundGame from "@/components/NotFoundGame";

const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--font-accent", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Page not found · Feectory",
  robots: { index: false, follow: false },
};

// Shown for unknown URLs, and for pages someone isn't allowed to see (like /admin).
// The whole page is a little skate game; its links get people back.
export default function NotFound() {
  return (
    <main className={`${accent.variable} bg-fc-panel text-fc-ink`}>
      <NotFoundGame />
    </main>
  );
}
