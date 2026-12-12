"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { KINDS, PLATFORMS } from "@/libs/dashboard/constants";
import { useCatalog } from "./CatalogContext";
import { routes } from "@/libs/dashboard/routes";
import type { ItemKind, LibraryItem, Platform } from "@/types/dashboard";
import { useWorkspace } from "./WorkspaceProvider";
import { TopBar } from "./AppShell";
import AdCard, { AdCardSkeleton, SaveToggle } from "./AdCard";
import AddLinkModal, { AddLinkInline } from "./AddLinkModal";
import { AppBadge, Button, CARD_GRID, EmptyState, FilterMenu, IconButton, PageBody, PageTitle, SearchInput, Tag, cx, type TabOption } from "./ui";
import { GridIcon, LibraryIcon, ListIcon, PlayIcon, PlusIcon, SearchIcon } from "./icons";

type LibrarySort = "newest" | "oldest";
type LibraryLayout = "grid" | "list";

const SORTS: TabOption<LibrarySort>[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
];

function ViewToggle({ view, onChange }: { view: LibraryLayout; onChange: (view: LibraryLayout) => void }) {
  const btn = (on: boolean) =>
    cx(
      "inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
      on ? "border-fc-field bg-white text-fc-ink" : "border-transparent bg-transparent text-fc-label hover:text-fc-ink"
    );
  return (
    <div role="group" aria-label="View" className="inline-flex gap-0.5 rounded-[10px] bg-fc-chip p-[3px]">
      <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => onChange("grid")} className={btn(view === "grid")}>
        <GridIcon size={16} />
      </button>
      <button type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => onChange("list")} className={btn(view === "list")}>
        <ListIcon size={16} />
      </button>
    </div>
  );
}

const LIST_COLS = "grid grid-cols-[64px_minmax(0,2.4fr)_minmax(0,1fr)_120px_140px_72px_96px] items-center gap-4 px-5";

function LibraryList({ items }: { items: LibraryItem[] }) {
  return (
    <div className="overflow-x-auto rounded-[14px] border border-fc-line bg-white">
      <div className="min-w-[860px]" role="table" aria-label="Library items">
        <div role="row" className={cx(LIST_COLS, "h-10 border-b border-fc-line bg-fc-panel text-xs font-medium text-fc-muted")}>
          <span role="columnheader">Preview</span>
          <span role="columnheader">Hook</span>
          <span role="columnheader">App</span>
          <span role="columnheader">Platform</span>
          <span role="columnheader">Format</span>
          <span role="columnheader">Length</span>
          <span role="columnheader" className="sr-only">
            Save
          </span>
        </div>
        {items.map((item) => (
          <div role="row" key={item.id} className={cx(LIST_COLS, "border-b border-fc-line-soft py-3 text-sm last:border-b-0 hover:bg-fc-panel")}>
            <Link role="cell" href={routes.item(item.id)} aria-label={`Open ${item.hook}`} className="flex h-[60px] w-12 items-center justify-center rounded-lg text-white" style={{ background: item.bg }}>
              <PlayIcon size={14} />
            </Link>
            <Link role="cell" href={routes.item(item.id)} className="truncate font-medium text-fc-ink no-underline hover:text-fc-accent-ink">
              “{item.hook}”
            </Link>
            <span role="cell" className="flex min-w-0 items-center gap-2">
              <AppBadge initial={item.initial} color={item.appColor} />
              <span className="truncate text-fc-ink-2">{item.app}</span>
            </span>
            <span role="cell">
              <Tag>{item.platform}</Tag>
            </span>
            <span role="cell" className="truncate text-fc-ink-3">
              {item.format}
            </span>
            <span role="cell" className="tabular-nums text-fc-muted">
              {item.duration}
            </span>
            <span role="cell">
              <SaveToggle itemId={item.id} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LibraryView() {
  const { items, collections, hydrated } = useWorkspace();
  const { apps, formats } = useCatalog();
  const params = useSearchParams();
  // ?preview=empty|loading shows those states for design review.
  const preview = params.get("preview");

  const [addOpen, setAddOpen] = useState(false);
  const [view, setView] = useState<LibraryLayout>("grid");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ItemKind | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [app, setApp] = useState<string | null>(null);
  const [collection, setCollection] = useState<string | null>(null);
  const [sort, setSort] = useState<LibrarySort>("newest");

  const allItems = useMemo(() => (preview === "empty" ? [] : items), [preview, items]);
  const loading = preview === "loading" || (!hydrated && preview !== "empty");
  const hasFilters = Boolean(query || kind || platform || format || app || collection);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inCollection = collection ? new Set(collections.find((c) => c.id === collection)?.itemIds || []) : null;
    const list = allItems.filter(
      (i) =>
        (!q || `${i.hook} ${i.caption} ${i.app} ${i.format} ${i.platform}`.toLowerCase().includes(q)) &&
        (!kind || i.kind === kind) &&
        (!platform || i.platform === platform) &&
        (!format || i.format === format) &&
        (!app || i.appSlug === app) &&
        (!inCollection || inCollection.has(i.id))
    );
    return list.sort((a, b) => (sort === "newest" ? b.publishedAt.localeCompare(a.publishedAt) : a.publishedAt.localeCompare(b.publishedAt)));
  }, [allItems, query, kind, platform, format, app, collection, collections, sort]);

  function clear() {
    setQuery("");
    setKind(null);
    setPlatform(null);
    setFormat(null);
    setApp(null);
    setCollection(null);
  }

  const isEmpty = !loading && allItems.length === 0;

  return (
    <>
      <TopBar
        crumbs={[{ label: "Discover", href: routes.library }, { label: "Library" }]}
        action={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <PlusIcon size={16} />
            Add link
          </Button>
        }
        mobileAction={
          <IconButton label="Add link" variant="primary" size={44} className="rounded-xl" onClick={() => setAddOpen(true)}>
            <PlusIcon size={18} />
          </IconButton>
        }
      />
      <PageBody>
        <PageTitle accent="library" description="Ads and organic posts from top apps, in one place. Save what works, then build from it.">
          Content
        </PageTitle>

        {!isEmpty && (
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              label="Search library"
              placeholder="Search hooks, apps, captions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full md:max-w-[340px] md:flex-[1_1_260px]"
            />
            <div role="group" aria-label="Filters" className="-mx-4 flex flex-auto items-center gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
              <FilterMenu label="Ads & organic" anyLabel="Ads & organic" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: k === "Ad" ? "Ads" : "Organic" }))} />
              <FilterMenu label="Platform" anyLabel="All platforms" value={platform} onChange={setPlatform} options={PLATFORMS.map((p) => ({ value: p, label: p }))} />
              <FilterMenu label="Format" anyLabel="All formats" value={format} onChange={setFormat} options={formats.map((f) => ({ value: f, label: f }))} />
              <FilterMenu label="App" anyLabel="All apps" value={app} onChange={setApp} options={apps.map((a) => ({ value: a.slug, label: a.name }))} />
              <FilterMenu label="Collection" anyLabel="Any collection" value={collection} onChange={setCollection} options={collections.map((c) => ({ value: c.id, label: c.name, count: c.itemIds.length }))} />
              {hasFilters && (
                <button type="button" onClick={clear} className="h-[34px] shrink-0 px-2 text-[13px] font-medium text-fc-accent hover:text-fc-accent-hover">
                  Clear
                </button>
              )}
            </div>
            <div className="ml-auto hidden items-center gap-2 md:flex">
              <FilterMenu label="Sort" anyLabel="Newest" value={sort === "newest" ? null : sort} onChange={(v) => setSort(v || "newest")} options={SORTS.slice(1)} />
              <ViewToggle view={view} onChange={setView} />
            </div>
          </div>
        )}

        {loading ? (
          <div aria-busy="true" aria-label="Loading library" className={CARD_GRID}>
            {Array.from({ length: 8 }, (_, i) => (
              <AdCardSkeleton key={i} />
            ))}
          </div>
        ) : isEmpty ? (
          <EmptyState icon={<LibraryIcon size={26} strokeWidth={1.6} />} title="Your library is empty" action={<AddLinkInline />}>
            Paste a link to any ad or organic post from TikTok, Instagram, Meta or YouTube. Feectory pulls in the video, caption and app details.
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<SearchIcon size={24} />} title="Nothing matches these filters" action={<Button onClick={clear}>Clear filters</Button>}>
            Try a different search or remove a filter.
          </EmptyState>
        ) : view === "list" ? (
          <LibraryList items={filtered} />
        ) : (
          <div className={CARD_GRID}>
            {filtered.map((item) => (
              <AdCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </PageBody>
      <AddLinkModal open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}
