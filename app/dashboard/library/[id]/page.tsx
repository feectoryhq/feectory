import type { Metadata } from "next";
import AdDetailView from "@/components/dashboard/library/AdDetailView";
import { getCatalog } from "@/libs/catalog/server";

interface AdDetailPageProps {
  params: Promise<{ id: string }>;
}

// Catalog items are prerendered; links added in the browser render on demand.
export const generateStaticParams = async () => (await getCatalog()).items.map((i) => ({ id: i.id }));

export async function generateMetadata({ params }: AdDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = (await getCatalog()).items.find((i) => i.id === decodeURIComponent(id));
  return { title: item ? `${item.app} · ${item.platform} · Feectory` : "Ad · Feectory" };
}

export default async function AdDetailPage({ params }: AdDetailPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  return <AdDetailView key={id} id={id} />;
}
