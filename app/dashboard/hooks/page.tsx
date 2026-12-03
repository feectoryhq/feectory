import type { Metadata } from "next";
import HooksView from "@/components/dashboard/hooks/HooksView";

export const metadata: Metadata = { title: "Hooks · Feectory" };

export default function HooksPage() {
  return <HooksView />;
}
