import { notFound } from "next/navigation";
import AppEditor from "@/components/admin/AppEditor";
import AuditList from "@/components/admin/AuditList";
import { AdminPage, Notice } from "@/components/admin/parts";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

export default async function EditAppPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { api } = await requireAdmin();
  try {
    const [app, { appGroups }, { entries }] = await Promise.all([api.getApp(slug), api.listApps(), api.audit({ type: "app", target: slug, limit: 50 })]);
    return (
      <AdminPage title={app.name} description={<span className="font-mono text-xs">{app.slug}</span>}>
        <AppEditor key={app.updatedAt} app={app} groups={appGroups} />
        <section className="flex flex-col gap-3 rounded-[14px] border border-fc-line bg-white p-5 lg:mr-[344px]">
          <h2 className="m-0 text-[15px] font-semibold">History</h2>
          <AuditList entries={entries} showTarget={false} />
        </section>
      </AdminPage>
    );
  } catch (e) {
    if (e instanceof AdminApiError && e.status === 404) notFound();
    return (
      <AdminPage title="App">
        <Notice>{e instanceof AdminApiError ? e.message : "Couldn't load the app."}</Notice>
      </AdminPage>
    );
  }
}
