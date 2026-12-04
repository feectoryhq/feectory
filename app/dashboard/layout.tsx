import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Instrument_Serif } from "next/font/google";
import AppShell from "@/components/dashboard/AppShell";
import { CatalogContextProvider } from "@/components/dashboard/CatalogContext";
import { WorkspaceProvider } from "@/components/dashboard/WorkspaceProvider";
import { getCatalog } from "@/libs/catalog/server";

const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--font-accent", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Workspace · Feectory",
  robots: { index: false, follow: false },
};

// Access (signed in + on the pilot list) is enforced in middleware.ts for
// every /dashboard request. This layout reads no cookies, so the workspace
// pages render statically and next/link can prefetch them for instant
// navigation. The catalog is loaded here once and shared with every page;
// the user's own data comes from the client workspace state.
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const catalog = await getCatalog();
  return (
    <div className={accent.variable}>
      <CatalogContextProvider catalog={catalog}>
        <WorkspaceProvider>
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </CatalogContextProvider>
    </div>
  );
}
