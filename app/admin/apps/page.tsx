import Link from "next/link";
import { buttonClass } from "@/components/dashboard/styles";
import { AppBadge } from "@/components/dashboard/ui";
import { PlusIcon } from "@/components/dashboard/icons";
import { AdminPage, Notice, StatusBadge, formatWhen } from "@/components/admin/parts";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

export default async function AdminAppsPage() {
  const { api } = await requireAdmin();
  let error: string | null = null;
  let data: Awaited<ReturnType<typeof api.listApps>> = { appGroups: [], apps: [] };
  try {
    data = await api.listApps();
  } catch (e) {
    error = e instanceof AdminApiError ? e.message : "Couldn't load apps.";
  }

  return (
    <AdminPage
      title="Apps"
      description="Every app in the catalog. An app's items only show once the app itself is published."
      actions={
        <Link href="/admin/apps/new" className={buttonClass({ variant: "primary" })}>
          <PlusIcon size={16} />
          New app
        </Link>
      }
    >
      {error && <Notice>{error}</Notice>}
      {!error && data.apps.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[#DCDCE3] bg-white px-6 py-14 text-center text-sm text-fc-muted">
          No apps yet. <Link href="/admin/apps/new">Add the first one</Link>.
        </div>
      ) : (
        data.appGroups.map((group) => {
          const apps = data.apps.filter((a) => a.group === group);
          if (!apps.length) return null;
          return (
            <section key={group} className="flex flex-col gap-2">
              <h2 className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-fc-label">{group}</h2>
              <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-2">
                {apps.map((app) => (
                  <li key={app.slug}>
                    <Link href={`/admin/apps/${app.slug}`} className="flex items-center gap-3 rounded-[14px] border border-fc-line bg-white p-3.5 text-fc-ink no-underline hover:shadow-fc-hover">
                      <AppBadge initial={app.initial} color={app.color} size={40} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">{app.name}</span>
                        <span className="truncate text-xs text-fc-muted">
                          {app.category} · {app.itemCount} item{app.itemCount === 1 ? "" : "s"} · edited {formatWhen(app.updatedAt)}
                        </span>
                      </span>
                      <StatusBadge status={app.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </AdminPage>
  );
}
