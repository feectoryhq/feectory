import AppEditor from "@/components/admin/AppEditor";
import { AdminPage, Notice } from "@/components/admin/parts";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

export default async function NewAppPage() {
  const { api } = await requireAdmin();
  try {
    const { appGroups } = await api.listApps();
    return (
      <AdminPage title="New app" description="It stays a draft, hidden from users, until you publish it.">
        <AppEditor app={null} groups={appGroups} />
      </AdminPage>
    );
  } catch (e) {
    return (
      <AdminPage title="New app">
        <Notice>{e instanceof AdminApiError ? e.message : "Couldn't load the app groups."}</Notice>
      </AdminPage>
    );
  }
}
