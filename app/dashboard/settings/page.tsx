import type { Metadata } from "next";
import SubscriptionView from "@/components/dashboard/settings/SubscriptionView";
import { loadBillingView } from "@/libs/billing/server";

export const metadata: Metadata = { title: "Subscription · Settings · Feectory" };

// Reads the user's plan on every request, unlike the static workspace pages.
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const billing = await loadBillingView({ checkout: first(params.checkout), sessionId: first(params.session_id) });
  return <SubscriptionView billing={billing} />;
}
