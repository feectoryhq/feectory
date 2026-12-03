import type { Metadata } from "next";
import AdDetailView from "@/components/dashboard/library/AdDetailView";
import { ITEMS } from "@/libs/dashboard/sample-data";

interface AdDetailPageProps {
  params: { id: string };
}

// Sample items are prerendered; links added in the browser render on demand.
export const generateStaticParams = () => ITEMS.map((i) => ({ id: i.id }));

export function generateMetadata({ params }: AdDetailPageProps): Metadata {
  const item = ITEMS.find((i) => i.id === decodeURIComponent(params.id));
  return { title: item ? `${item.app} · ${item.platform} · Feectory` : "Ad · Feectory" };
}

export default function AdDetailPage({ params }: AdDetailPageProps) {
  const id = decodeURIComponent(params.id);
  return <AdDetailView key={id} id={id} />;
}
