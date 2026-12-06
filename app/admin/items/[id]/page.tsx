import { notFound } from "next/navigation";
import AuditList from "@/components/admin/AuditList";
import ItemEditor from "@/components/admin/ItemEditor";
import { AdminPage, Notice } from "@/components/admin/parts";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { api } = await requireAdmin();
  try {
    const [item, { apps }, { entries }] = await Promise.all([api.getItem(id), api.listApps(), api.audit({ type: "item", target: id, limit: 50 })]);
    const sha = item.media.mode === "hosted" ? item.media.sha256 : null;
    const [video, poster, thumb] = sha
      ? await Promise.all([api.previewUrl(sha, "video"), api.previewUrl(sha, "poster"), api.previewUrl(sha, "thumb")])
      : [null, null, null];
    return (
      <AdminPage title={item.hook || item.id} description={<span className="font-mono text-xs">{item.id}</span>}>
        <ItemEditor
          key={item.updatedAt}
          item={item}
          apps={apps}
          preview={{ video, poster, thumb }}
          history={
            <section className="flex flex-col gap-3 rounded-[14px] border border-fc-line bg-white p-5">
              <h2 className="m-0 text-[15px] font-semibold">History</h2>
              <AuditList entries={entries} showTarget={false} />
            </section>
          }
        />
      </AdminPage>
    );
  } catch (e) {
    if (e instanceof AdminApiError && e.status === 404) notFound();
    return (
      <AdminPage title="Item">
        <Notice>{e instanceof AdminApiError ? e.message : "Couldn't load the item."}</Notice>
      </AdminPage>
    );
  }
}
