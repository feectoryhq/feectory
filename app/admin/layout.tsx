import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminNav from "@/components/admin/AdminNav";
import { requireAdmin } from "@/libs/admin/session";

export const metadata: Metadata = {
  title: "Admin · Feectory",
  robots: { index: false, follow: false },
};

// Curation for the Feectory team. Hidden (404) unless CATALOG_ADMIN_KEY is set
// and the signed-in user is in ADMIN_EMAILS; every action checks again.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { email } = await requireAdmin();
  return (
    <div className="min-h-screen bg-fc-panel text-fc-ink">
      <AdminNav email={email} />
      <main>{children}</main>
    </div>
  );
}
