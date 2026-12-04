import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog } from "@/libs/catalog/server";
import HookDemoView from "@/components/dashboard/hooks/HookDemoView";

interface HookPageProps {
  params: Promise<{ id: string }>;
}

export const generateStaticParams = async (): Promise<{ id: string }[]> => (await getCatalog()).hooks.map((h) => ({ id: h.id }));

export async function generateMetadata({ params }: HookPageProps): Promise<Metadata> {
  const { id } = await params;
  const hook = (await getCatalog()).hooks.find((h) => h.id === id);
  return { title: hook ? `Demo mode · ${hook.character} · Feectory` : "Hook not found · Feectory" };
}

export default async function HookDemoPage({ params }: HookPageProps) {
  const { id } = await params;
  if (!(await getCatalog()).hooks.some((h) => h.id === id)) notFound();
  return <HookDemoView initialHookId={id} />;
}
