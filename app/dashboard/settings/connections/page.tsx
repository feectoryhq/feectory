import type { Metadata } from "next";
import ConnectionsView from "@/components/dashboard/settings/ConnectionsView";

export const metadata: Metadata = { title: "Connections · Settings · Feectory" };

export default function SettingsConnectionsPage() {
  return <ConnectionsView />;
}
