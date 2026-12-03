import type { Metadata } from "next";
import SubscriptionView from "@/components/dashboard/settings/SubscriptionView";

export const metadata: Metadata = { title: "Subscription · Settings · Feectory" };

export default function SettingsPage() {
  return <SubscriptionView />;
}
