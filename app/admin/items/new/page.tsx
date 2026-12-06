import { AdminPage, Notice } from "@/components/admin/parts";
import ItemEditor from "@/components/admin/ItemEditor";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

export default async function NewItemPage() {
  const { api } = await requireAdmin();
  try {
    const { apps } = await api.listApps();
    return (
      <AdminPage title="New item" description="Add an ad or organic post. It stays a draft, hidden from users, until you publish it.">
        <ItemEditor item={null} apps={apps.filter((a) => a.status !== "removed")} preview={{ video: null, poster: null, thumb: null }} />
      </AdminPage>
    );
  } catch (e) {
    return (
      <AdminPage title="New item">
        <Notice>{e instanceof AdminApiError ? e.message : "Couldn't load the apps."}</Notice>
      </AdminPage>
    );
  }
}
