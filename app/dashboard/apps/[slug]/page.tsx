import type { Metadata } from "next";
import AppDetailView from "@/components/dashboard/apps/AppDetailView";
import { getCatalog } from "@/libs/catalog/server";

interface AppPageProps {
  params: Promise<{ slug: string }>;
}

export const generateStaticParams = async () => (await getCatalog()).apps.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: AppPageProps): Promise<Metadata> {
  const { slug } = await params;
  const app = (await getCatalog()).apps.find((a) => a.slug === slug);
  return { title: app ? `${app.name} · Apps · Feectory` : "App · Feectory" };
}

export default async function AppPage({ params }: AppPageProps) {
  const { slug } = await params;
  return <AppDetailView key={slug} slug={slug} />;
}
