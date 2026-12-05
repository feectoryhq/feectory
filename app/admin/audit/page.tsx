import Link from "next/link";
import AuditList from "@/components/admin/AuditList";
import { AdminPage, Notice } from "@/components/admin/parts";
import { buttonClass } from "@/components/dashboard/styles";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";

const PAGE_SIZE = 100;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const { api } = await requireAdmin();
  const before = Number.parseInt((await searchParams).before ?? "", 10) || undefined;
  try {
    const { entries } = await api.audit({ before, limit: PAGE_SIZE });
    const last = entries.at(-1);
    return (
      <AdminPage title="Audit log" description="Every create, edit, publish and removal, newest first, with who did it.">
        <section className="rounded-[14px] border border-fc-line bg-white px-5 py-2">
          <AuditList entries={entries} />
        </section>
        <div className="flex justify-between">
          {before ? (
            <Link href="/admin/audit" className={buttonClass({ size: "sm" })}>
              Newest
            </Link>
          ) : (
            <span />
          )}
          {last && entries.length === PAGE_SIZE && (
            <Link href={`/admin/audit?before=${last.id}`} className={buttonClass({ size: "sm" })}>
              Older
            </Link>
          )}
        </div>
      </AdminPage>
    );
  } catch (e) {
    return (
      <AdminPage title="Audit log">
        <Notice>{e instanceof AdminApiError ? e.message : "Couldn't load the audit log."}</Notice>
      </AdminPage>
    );
  }
}
