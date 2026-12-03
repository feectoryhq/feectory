import type { Metadata } from "next";
import AppDetailView from "@/components/dashboard/apps/AppDetailView";
import { APPS, getApp } from "@/libs/dashboard/sample-data";

interface AppPageProps {
  params: { slug: string };
}

export const generateStaticParams = () => APPS.map((a) => ({ slug: a.slug }));

export function generateMetadata({ params }: AppPageProps): Metadata {
  const app = getApp(params.slug);
  return { title: app ? `${app.name} · Apps · Feectory` : "App · Feectory" };
}

export default function AppPage({ params }: AppPageProps) {
  return <AppDetailView key={params.slug} slug={params.slug} />;
}
