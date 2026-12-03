import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HOOKS, getHook } from "@/libs/dashboard/hooks-data";
import HookDemoView from "@/components/dashboard/hooks/HookDemoView";

interface HookPageProps {
  params: { id: string };
}

export const generateStaticParams = (): { id: string }[] => HOOKS.map((h) => ({ id: h.id }));

export function generateMetadata({ params }: HookPageProps): Metadata {
  const hook = getHook(params.id);
  return { title: hook ? `Demo mode · ${hook.character} · Feectory` : "Hook not found · Feectory" };
}

export default function HookDemoPage({ params }: HookPageProps) {
  if (!getHook(params.id)) notFound();
  return <HookDemoView initialHookId={params.id} />;
}
