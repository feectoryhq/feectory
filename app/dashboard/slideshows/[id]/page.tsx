import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SLIDESHOWS, getSlideshow } from "@/libs/dashboard/slideshows-data";
import SlideshowViewer from "@/components/dashboard/slideshows/SlideshowViewer";

interface SlideshowPageProps {
  params: Promise<{ id: string }>;
}

export const generateStaticParams = (): { id: string }[] => SLIDESHOWS.map((s) => ({ id: s.id }));

export async function generateMetadata({ params }: SlideshowPageProps): Promise<Metadata> {
  const { id } = await params;
  const show = getSlideshow(id);
  return { title: show ? `${show.title} · Slideshows · Feectory` : "Slideshow not found · Feectory" };
}

export default async function SlideshowPage({ params }: SlideshowPageProps) {
  const { id } = await params;
  if (!getSlideshow(id)) notFound();
  return <SlideshowViewer id={id} />;
}
