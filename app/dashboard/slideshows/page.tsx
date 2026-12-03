import type { Metadata } from "next";
import SlideshowsView from "@/components/dashboard/slideshows/SlideshowsView";

export const metadata: Metadata = { title: "Slideshows · Feectory" };

export default function SlideshowsPage() {
  return <SlideshowsView />;
}
