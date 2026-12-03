import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HOOKS, getHook } from "@/libs/dashboard/hooks-data";
import HookDemoView from "@/components/dashboard/hooks/HookDemoView";

interface HookPageProps {
  params: Promise<{ id: string }>;
}

export const generateStaticParams = (): { id: string }[] => HOOKS.map((h) => ({ id: h.id }));

export async function generateMetadata({ params }: HookPageProps): Promise<Metadata> {
  const { id } = await params;
  const hook = getHook(id);
  return { title: hook ? `Demo mode · ${hook.character} · Feectory` : "Hook not found · Feectory" };
}

export default async function HookDemoPage({ params }: HookPageProps) {
  const { id } = await params;
  if (!getHook(id)) notFound();
  return <HookDemoView initialHookId={id} />;
}
