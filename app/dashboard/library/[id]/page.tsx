import type { Metadata } from "next";
import AdDetailView from "@/components/dashboard/library/AdDetailView";
import { ITEMS } from "@/libs/dashboard/sample-data";

interface AdDetailPageProps {
  params: Promise<{ id: string }>;
}

// Sample items are prerendered; links added in the browser render on demand.
export const generateStaticParams = () => ITEMS.map((i) => ({ id: i.id }));

export async function generateMetadata({ params }: AdDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = ITEMS.find((i) => i.id === decodeURIComponent(id));
  return { title: item ? `${item.app} · ${item.platform} · Feectory` : "Ad · Feectory" };
}

export default async function AdDetailPage({ params }: AdDetailPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  return <AdDetailView key={id} id={id} />;
}
