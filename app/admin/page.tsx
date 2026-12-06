import Link from "next/link";
import { buttonClass, inputClass } from "@/components/dashboard/styles";
import { PlusIcon } from "@/components/dashboard/icons";
import { AdminPage, Notice, StatusBadge, formatWhen, selectClass } from "@/components/admin/parts";
import { AdminApiError } from "@/libs/admin/client";
import { requireAdmin } from "@/libs/admin/session";
import { STATUSES, type Status } from "@/libs/admin/types";

const PAGE_SIZE = 50;

type Search = Promise<{ status?: string; app?: string; q?: string; offset?: string }>;

export default async function AdminItemsPage({ searchParams }: { searchParams: Search }) {
  const { api } = await requireAdmin();
  const params = await searchParams;
  const status = STATUSES.includes(params.status as Status) ? (params.status as Status) : undefined;
  const offset = Math.max(0, Number.parseInt(params.offset ?? "0", 10) || 0);

  let error: string | null = null;
  let data: Awaited<ReturnType<typeof api.listItems>> = { items: [], hasMore: false };
  let apps: Awaited<ReturnType<typeof api.listApps>>["apps"] = [];
  try {
    [data, { apps }] = await Promise.all([api.listItems({ status, app: params.app, q: params.q, limit: PAGE_SIZE, offset }), api.listApps()]);
  } catch (e) {
    error = e instanceof AdminApiError ? e.message : "Couldn't load items.";
  }
  const appName = new Map(apps.map((a) => [a.slug, a.name]));

  const pageHref = (nextOffset: number) => {
    const q = new URLSearchParams();
    if (status) q.set("status", status);
    if (params.app) q.set("app", params.app);
    if (params.q) q.set("q", params.q);
    if (nextOffset) q.set("offset", String(nextOffset));
    const qs = q.toString();
    return `/admin${qs ? `?${qs}` : ""}`;
  };

  return (
    <AdminPage
      title="Items"
      description="Ads and organic posts in the catalog. New items start as drafts; publish them when their breakdown is ready."
      actions={
        <Link href="/admin/items/new" className={buttonClass({ variant: "primary" })}>
          <PlusIcon size={16} />
          New item
        </Link>
      }
    >
      <form method="get" className="grid gap-2 rounded-[14px] border border-fc-line bg-white p-3 md:grid-cols-[1fr_180px_220px_auto]">
        <label className="sr-only" htmlFor="q">
          Search
        </label>
        <input id="q" name="q" defaultValue={params.q ?? ""} placeholder="Search ID, hook or advertiser" className={inputClass} />
        <label className="sr-only" htmlFor="status">
          Status
        </label>
        <select id="status" name="status" defaultValue={status ?? ""} className={selectClass}>
          <option value="">Any status</option>
          <option value="draft">Drafts</option>
          <option value="published">Published</option>
          <option value="removed">Removed</option>
        </select>
        <label className="sr-only" htmlFor="app">
          App
        </label>
        <select id="app" name="app" defaultValue={params.app ?? ""} className={selectClass}>
          <option value="">Any app</option>
          {apps.map((a) => (
            <option key={a.slug} value={a.slug}>
              {a.name}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonClass({ variant: "secondary" })}>
          Filter
        </button>
      </form>

      {error && <Notice>{error}</Notice>}

      {!error && data.items.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[#DCDCE3] bg-white px-6 py-14 text-center text-sm text-fc-muted">
          No items match. {apps.length === 0 ? <Link href="/admin/apps/new">Add an app first</Link> : <Link href="/admin/items/new">Add the first one</Link>}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-fc-line bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-fc-line text-xs uppercase tracking-[0.06em] text-fc-label">
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">App</th>
                <th className="px-4 py-3 font-semibold">Platform</th>
                <th className="px-4 py-3 font-semibold">Media</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Last edit</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id} className="border-b border-fc-line-soft last:border-0 hover:bg-fc-panel">
                  <td className="max-w-[320px] px-4 py-3">
                    <Link href={`/admin/items/${item.id}`} className="block font-medium text-fc-ink no-underline hover:underline">
                      {item.hook || <span className="text-fc-muted">No hook yet</span>}
                    </Link>
                    <span className="block truncate font-mono text-xs text-fc-muted">{item.id}</span>
                  </td>
                  <td className="px-4 py-3">{appName.get(item.appSlug) ?? item.appSlug}</td>
                  <td className="px-4 py-3">
                    {item.platform} · {item.kind}
                  </td>
                  <td className="px-4 py-3 text-fc-muted">{item.media.mode === "hosted" ? "Video" : item.media.mode === "embed" ? "Embed" : "None"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-fc-muted">
                    {formatWhen(item.updatedAt)}
                    {item.updatedBy && <span className="block truncate">{item.updatedBy}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(offset > 0 || data.hasMore) && (
        <div className="flex justify-between">
          {offset > 0 ? (
            <Link href={pageHref(Math.max(0, offset - PAGE_SIZE))} className={buttonClass({ size: "sm" })}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          {data.hasMore && (
            <Link href={pageHref(offset + PAGE_SIZE)} className={buttonClass({ size: "sm" })}>
              Older
            </Link>
          )}
        </div>
      )}
    </AdminPage>
  );
}
