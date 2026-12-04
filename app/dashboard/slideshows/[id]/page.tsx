import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog } from "@/libs/catalog/server";
import SlideshowViewer from "@/components/dashboard/slideshows/SlideshowViewer";

interface SlideshowPageProps {
  params: Promise<{ id: string }>;
}

export const generateStaticParams = async (): Promise<{ id: string }[]> => (await getCatalog()).slideshows.map((s) => ({ id: s.id }));

export async function generateMetadata({ params }: SlideshowPageProps): Promise<Metadata> {
  const { id } = await params;
  const show = (await getCatalog()).slideshows.find((s) => s.id === id);
  return { title: show ? `${show.title} · Slideshows · Feectory` : "Slideshow not found · Feectory" };
}

export default async function SlideshowPage({ params }: SlideshowPageProps) {
  const { id } = await params;
  if (!(await getCatalog()).slideshows.some((s) => s.id === id)) notFound();
  return <SlideshowViewer id={id} />;
}
