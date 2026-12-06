import BulkRemoveForm from "@/components/admin/BulkRemoveForm";
import { AdminPage, Notice } from "@/components/admin/parts";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

export default async function BulkRemovePage() {
  const { api } = await requireAdmin();
  try {
    const [{ apps }, { items }] = await Promise.all([api.listApps(), api.listItems({ limit: 200 })]);
    const advertisers = [...new Set(items.map((i) => i.advertiser))].sort((a, b) => a.localeCompare(b));
    return (
      <AdminPage
        title="Remove content"
        description="Take down everything from one advertiser or one app in a single action, for takedown requests. Nothing is deleted: items are marked removed, with your reason in the audit log."
      >
        <BulkRemoveForm apps={apps.filter((a) => a.status !== "removed")} advertisers={advertisers} />
      </AdminPage>
    );
  } catch (e) {
    return (
      <AdminPage title="Remove content">
        <Notice>{e instanceof AdminApiError ? e.message : "Couldn't load the catalog."}</Notice>
      </AdminPage>
    );
  }
}
