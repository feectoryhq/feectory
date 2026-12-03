import type { Metadata } from "next";
import ProfileView from "@/components/dashboard/settings/ProfileView";

export const metadata: Metadata = { title: "Profile · Settings · Feectory" };

export default function SettingsProfilePage() {
  return <ProfileView />;
}
