import type { ReactNode } from "react";
import type { Metadata } from "next";
import config from "@/config";
import { getSEOTags } from "@/libs/seo";
import "./signin.css";

export const metadata: Metadata = getSEOTags({
  title: `Sign-in to ${config.appName}`,
  canonicalUrlRelative: "/signin",
  extraTags: { robots: { index: false, follow: false } },
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
