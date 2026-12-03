import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SLIDESHOWS, getSlideshow } from "@/libs/dashboard/slideshows-data";
import SlideshowViewer from "@/components/dashboard/slideshows/SlideshowViewer";

interface SlideshowPageProps {
  params: { id: string };
}

export const generateStaticParams = (): { id: string }[] => SLIDESHOWS.map((s) => ({ id: s.id }));

export function generateMetadata({ params }: SlideshowPageProps): Metadata {
  const show = getSlideshow(params.id);
  return { title: show ? `${show.title} · Slideshows · Feectory` : "Slideshow not found · Feectory" };
}

export default function SlideshowPage({ params }: SlideshowPageProps) {
  if (!getSlideshow(params.id)) notFound();
  return <SlideshowViewer id={params.id} />;
}
