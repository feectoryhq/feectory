import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Instrument_Serif } from "next/font/google";
import AppShell from "@/components/dashboard/AppShell";
import { WorkspaceProvider } from "@/components/dashboard/WorkspaceProvider";

const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--font-accent", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Workspace · Feectory",
  robots: { index: false, follow: false },
};

// Access (signed in + on the pilot list) is enforced in middleware.ts for
// every /dashboard request. This layout reads no cookies, so the workspace
// pages render statically and next/link can prefetch them for instant
// navigation. Pages hold no server data: everything comes from the client
// workspace state.
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className={accent.variable}>
      <WorkspaceProvider>
        <AppShell>{children}</AppShell>
      </WorkspaceProvider>
    </div>
  );
}
