"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { routes } from "@/libs/dashboard/routes";
import { COLLECTION_TABS } from "@/libs/dashboard/collections-data";
import type { CollectionTab } from "@/libs/dashboard/collections-data";
import type { CollectionView, LibraryItem, Workspace } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar } from "../AppShell";
import { Button, EmptyState, IconButton, PageBody, PageTitle, SegmentedTabs, Skeleton, Tag } from "../ui";
import { BookmarkIcon, PlayIcon, PlusIcon } from "../icons";
import CollectionFormModal from "./CollectionFormModal";
import type { CollectionFormValues } from "./CollectionFormModal";

const GRID = "grid grid-cols-1 gap-4 min-[560px]:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] sm:gap-6";
const SKELETON_TILES = ["bg-fc-skel", "bg-fc-skel-2", "bg-fc-skel-2", "bg-fc-skel"];

function CollectionCard({ collection, getItem }: { collection: CollectionView; getItem: Workspace["getItem"] }) {
  const thumbs = collection.itemIds
    .map((id) => getItem(id))
    .filter((item): item is LibraryItem => Boolean(item))
    .slice(0, 4);
  const count = collection.itemIds.length;
  return (
    <Link
      href={routes.collection(collection.id)}
      className="group flex flex-col gap-3.5 rounded-2xl border border-fc-line bg-white px-2.5 pb-4 pt-2.5 text-fc-ink no-underline transition-shadow hover:shadow-fc-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
    >
      <div aria-hidden="true" className="grid aspect-[4/3] grid-cols-2 gap-1 overflow-hidden rounded-[10px]">
        {[0, 1, 2, 3].map((i) =>
          thumbs[i] ? (
            <div key={i} className="flex items-end p-2 text-white/90" style={{ background: thumbs[i].bg }}>
              <PlayIcon size={12} />
            </div>
          ) : (
            <div key={i} className={SKELETON_TILES[i]} />
          )
        )}
      </div>
      <div className="flex items-start justify-between gap-2 px-1.5">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-[15px] font-semibold">{collection.name}</span>
          <span className="text-[13px] text-fc-muted">
            {count} {count === 1 ? "item" : "items"} · {collection.updated}
          </span>
        </div>
        {collection.shared && <Tag className="h-[22px]">Shared</Tag>}
      </div>
    </Link>
  );
}

function CollectionCardSkeleton() {
  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-fc-line px-2.5 pb-4 pt-2.5">
      <div className="grid aspect-[4/3] grid-cols-2 gap-1 overflow-hidden rounded-[10px]">
        {SKELETON_TILES.map((cls, i) => (
          <div key={i} className={`animate-pulse ${cls}`} />
        ))}
      </div>
      <div className="flex flex-col gap-2 px-1.5">
        <Skeleton className="h-3 w-3/5" />
        <Skeleton className="h-2.5 w-2/5 bg-fc-skel" />
      </div>
    </div>
  );
}

export default function CollectionsView() {
  const { collections, getItem, createCollection, updateCollection, hydrated } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  // ?preview=empty|loading shows those states for design review.
  const preview = params.get("preview");

  const [tab, setTab] = useState<CollectionTab>("all");
  const [creating, setCreating] = useState(false);
  const openCreate = useCallback(() => setCreating(true), []);
  const closeCreate = useCallback(() => setCreating(false), []);

  const all = useMemo(() => (preview === "empty" ? [] : collections), [preview, collections]);
  const loading = preview === "loading" || (!hydrated && preview !== "empty");
  const isEmpty = !loading && all.length === 0;
  const list = tab === "shared" ? all.filter((c) => c.shared) : tab === "mine" ? all.filter((c) => !c.shared) : all;

  function create({ name, description, shared }: CollectionFormValues) {
    const id = createCollection(name, { shared });
    // createCollection takes no description; state updates run in order, so patch it right after.
    if (description) updateCollection(id, { description });
    setCreating(false);
    router.push(routes.collection(id));
  }

  return (
    <>
      <TopBar
        crumbs={[{ label: "Discover", href: routes.library }, { label: "Collections" }]}
        action={
          <Button variant="primary" onClick={openCreate}>
            <PlusIcon size={16} strokeWidth={2} />
            New collection
          </Button>
        }
        mobileAction={
          <IconButton label="New collection" variant="primary" size={44} className="rounded-xl" onClick={openCreate}>
            <PlusIcon size={18} strokeWidth={2} />
          </IconButton>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageTitle accent="collections" description="Group ads and organic posts by idea, campaign or client. Share a collection with reviewers in one link.">
            Your
          </PageTitle>
          {!isEmpty && <SegmentedTabs label="Filter collections" options={COLLECTION_TABS} value={tab} onChange={setTab} />}
        </div>

        {loading ? (
          <div aria-busy="true" aria-label="Loading collections" className={GRID}>
            {Array.from({ length: 6 }, (_, i) => (
              <CollectionCardSkeleton key={i} />
            ))}
          </div>
        ) : isEmpty ? (
          <EmptyState
            icon={<BookmarkIcon size={26} strokeWidth={1.6} />}
            title="No collections yet"
            action={
              <>
                <Button variant="primary" onClick={openCreate}>
                  <PlusIcon size={16} strokeWidth={2} />
                  New collection
                </Button>
                <Button href={routes.library}>Browse library</Button>
              </>
            }
          >
            Collections keep the posts you want to come back to, sorted by campaign, hook style or client. Save anything from the library to start one.
          </EmptyState>
        ) : (
          <div className={GRID}>
            {list.map((c) => (
              <CollectionCard key={c.id} collection={c} getItem={getItem} />
            ))}
            <button
              type="button"
              onClick={openCreate}
              className="flex min-h-[180px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[#DCDCE3] bg-fc-panel text-sm font-medium text-fc-ink-3 transition-colors hover:border-fc-accent-line hover:text-fc-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent min-[560px]:min-h-[280px]"
            >
              <span aria-hidden="true" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-fc-field bg-white text-fc-accent">
                <PlusIcon size={18} strokeWidth={2} />
              </span>
              New collection
            </button>
          </div>
        )}
      </PageBody>
      {creating && <CollectionFormModal onClose={closeCreate} onSubmit={create} />}
    </>
  );
}
