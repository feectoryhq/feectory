"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { routes } from "@/libs/dashboard/routes";
import type { LibraryItem, TrackedApp } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar } from "../AppShell";
import AdCard from "../AdCard";
import { Button, EmptyState, FilterMenu, PageBody, PageTitle, SegmentedTabs, type ButtonSize, type TabOption } from "../ui";
import { AppsIcon, SearchIcon } from "../icons";
import { BellIcon } from "./icons";
import { getAppProfile } from "./app-profiles";
import { useCatalog } from "../CatalogContext";

const TABS = ["All", "Ads", "Organic", "Slideshows"] as const;
type ContentTab = (typeof TABS)[number];

type Sort = "newest" | "oldest";
const SORTS: TabOption<Sort>[] = [{ value: "oldest", label: "Oldest" }];

const isSlideshow = (i: LibraryItem) => i.format === "Carousel";

function matchesTab(item: LibraryItem, tab: ContentTab): boolean {
  if (tab === "Ads") return item.kind === "Ad";
  if (tab === "Organic") return item.kind === "Organic" && !isSlideshow(item);
  if (tab === "Slideshows") return isSlideshow(item);
  return true;
}

function joinStores(stores: string[]): string {
  return stores.length > 1 ? `${stores.slice(0, -1).join(", ")} and ${stores[stores.length - 1]}` : stores[0];
}

function FollowButton({ app, size = "md" }: { app: TrackedApp; size?: ButtonSize }) {
  const { isFollowing, toggleFollow } = useWorkspace();
  const on = isFollowing(app.slug);
  return (
    <Button size={size} variant={on ? "selected" : "secondary"} aria-pressed={on} onClick={() => toggleFollow(app.slug)}>
      <BellIcon size={size === "md" ? 16 : 14} />
      {on ? "Following" : "Follow"}
    </Button>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-[92px] flex-col gap-0.5 rounded-xl border border-fc-line px-3.5 py-3">
      <span className="text-xl font-semibold tabular-nums">{value}</span>
      <span className="text-xs text-fc-muted">{label}</span>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm leading-[21px] text-fc-ink-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fc-accent" />
          {t}
        </li>
      ))}
    </ul>
  );
}

function NotFound() {
  return (
    <>
      <TopBar crumbs={[{ label: "Discover", href: routes.library }, { label: "Apps", href: routes.apps }, { label: "Not found" }]} />
      <PageBody>
        <EmptyState
          icon={<AppsIcon size={26} strokeWidth={1.6} />}
          title="We don’t track this app yet"
          action={
            <Button variant="primary" href={routes.apps}>
              Back to Apps
            </Button>
          }
        >
          The link may be wrong, or the app isn’t in the showcase. Browse the apps we follow, or suggest this one from the Apps page.
        </EmptyState>
      </PageBody>
    </>
  );
}

function AppDetail({ app }: { app: TrackedApp }) {
  const router = useRouter();
  const { items, createProject } = useWorkspace();
  const [tab, setTab] = useState<ContentTab>("All");
  const [platform, setPlatform] = useState<LibraryItem["platform"] | null>(null);
  const [sort, setSort] = useState<Sort>("newest");

  const appItems = useMemo(() => items.filter((i) => i.appSlug === app.slug), [items, app.slug]);
  const { appNotes } = useCatalog();
  const profile = useMemo(() => getAppProfile(app, appItems, appNotes[app.slug]), [app, appItems, appNotes]);
  const platforms = useMemo(() => [...new Set(appItems.map((i) => i.platform))], [appItems]);

  const shown = useMemo(
    () =>
      appItems
        .filter((i) => matchesTab(i, tab) && (!platform || i.platform === platform))
        .sort((a, b) => (sort === "newest" ? b.publishedAt.localeCompare(a.publishedAt) : a.publishedAt.localeCompare(b.publishedAt))),
    [appItems, tab, platform, sort]
  );

  const postTotal = profile.platforms.reduce((sum, p) => sum + p.count, 0) || 1;

  function startProject() {
    const id = createProject({ name: `${app.name}-inspired project`, refIds: appItems.slice(0, 6).map((i) => i.id) });
    router.push(routes.project(id));
  }

  const startLabel = `Start a project from ${app.name}`;

  return (
    <>
      <TopBar
        crumbs={[{ label: "Discover", href: routes.library }, { label: "Apps", href: routes.apps }, { label: app.name }]}
        action={
          <>
            <FollowButton app={app} />
            <Button variant="primary" onClick={startProject}>
              {startLabel}
            </Button>
          </>
        }
        mobileAction={<FollowButton app={app} size="sm" />}
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-4 md:gap-5">
          <span
            aria-hidden="true"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] text-2xl font-bold text-white md:h-[72px] md:w-[72px] md:rounded-[18px] md:text-[30px]"
            style={{ background: app.color }}
          >
            {app.initial}
          </span>
          <PageTitle
            accent="playbook"
            className="min-w-0 flex-[1_1_360px]"
            description={`${profile.kind} · ${joinStores(profile.stores)} · Everything we’ve collected from its ads and social accounts.`}
          >
            {app.name}
          </PageTitle>
          <div className="flex flex-wrap gap-2.5">
            <Stat value={app.counts.ads} label="Ads" />
            <Stat value={app.counts.organic} label="Organic" />
            <Stat value={app.counts.slideshows} label="Slideshows" />
          </div>
          <Button variant="primary" onClick={startProject} className="w-full md:hidden">
            {startLabel}
          </Button>
        </div>

        <div className="flex flex-wrap items-start gap-8">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedTabs label="Content type" options={TABS} value={tab} onChange={setTab} />
              <div className="flex gap-2">
                <FilterMenu label="Platform" anyLabel="All platforms" value={platform} onChange={setPlatform} options={platforms.map((p) => ({ value: p, label: p }))} />
                <FilterMenu label="Sort" anyLabel="Newest" value={sort === "newest" ? null : sort} onChange={(v) => setSort(v || "newest")} options={SORTS} />
              </div>
            </div>
            {shown.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-5">
                {shown.map((item) => (
                  <AdCard key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<SearchIcon size={24} />}
                title={appItems.length ? "Nothing matches these filters" : `No ${app.name} content collected yet`}
                action={
                  appItems.length ? (
                    <Button
                      onClick={() => {
                        setTab("All");
                        setPlatform(null);
                      }}
                    >
                      Show everything
                    </Button>
                  ) : null
                }
              >
                {appItems.length ? `Try another content type or platform.` : "New ads and posts from this app will show up here."}
              </EmptyState>
            )}
          </div>

          <aside aria-label={`${app.name} insights`} className="flex min-w-0 flex-[1_1_260px] flex-col gap-4">
            {profile.patterns.length > 0 && (
              <section aria-labelledby="app-patterns" className="flex flex-col gap-3 rounded-[14px] border border-fc-line bg-fc-panel px-5 py-[18px]">
                <h2 id="app-patterns" className="m-0 text-[15px] font-semibold">
                  Patterns we see
                </h2>
                <Bullets items={profile.patterns} />
              </section>
            )}
            {profile.platforms.length > 0 && (
              <section aria-labelledby="app-where" className="flex flex-col gap-3 rounded-[14px] border border-fc-line px-5 py-[18px]">
                <h2 id="app-where" className="m-0 text-[15px] font-semibold">
                  Where it posts
                </h2>
                <dl className="m-0 flex flex-col gap-2.5 text-[13px]">
                  {profile.platforms.map((p) => {
                    const pct = Math.round((p.count / postTotal) * 100);
                    return (
                      <div key={p.name} className="flex flex-col gap-2.5">
                        <div className="flex justify-between">
                          <dt className="text-fc-ink-2">{p.name}</dt>
                          <dd className="m-0 text-fc-muted">
                            {p.count} {p.count === 1 ? "item" : "items"}
                          </dd>
                        </div>
                        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-fc-skel-2">
                          <div className="h-1.5 bg-fc-accent" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}
          </aside>
        </div>
      </PageBody>
    </>
  );
}

export default function AppDetailView({ slug }: { slug: string }) {
  const app = useCatalog().getApp(slug);
  return app ? <AppDetail app={app} /> : <NotFound />;
}
