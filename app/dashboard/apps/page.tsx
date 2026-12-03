import type { Metadata } from "next";
import AppsView from "@/components/dashboard/apps/AppsView";

export const metadata: Metadata = { title: "Apps · Feectory" };

export default function AppsPage() {
  return <AppsView />;
}
