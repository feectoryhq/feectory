import type { Metadata } from "next";
import CollectionDetail from "@/components/dashboard/collections/CollectionDetail";

// The page holds no server data (the collection loads in the browser), so each
// id renders once on first visit and is then served static.
export const generateStaticParams = (): { id: string }[] => [];

export const metadata: Metadata = { title: "Collection · Feectory" };

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CollectionDetail id={id} />;
}
