"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { PLATFORMS } from "@/libs/dashboard/constants";
import { routes } from "@/libs/dashboard/routes";
import { COLLECTION_SORTS, collectionDescription } from "@/libs/dashboard/collections-data";
import type { CollectionSort } from "@/libs/dashboard/collections-data";
import type { CollectionView, LibraryItem, Platform } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar } from "../AppShell";
import AdCard, { AdCardSkeleton } from "../AdCard";
import { Button, CARD_GRID, EmptyState, IconButton, Modal, PageBody, PillTabs, Skeleton, Switch } from "../ui";
import { BookmarkIcon, CloseIcon, CopyIcon, EditIcon, LockIcon, PlusIcon, TrashIcon } from "../icons";
import { AccentTitle, ActionMenu, ConfirmDialog, ItemPickerModal, NotFoundState, SortMenu } from "./shared";
import type { ActionMenuItem } from "./shared";
import CollectionFormModal from "./CollectionFormModal";
import { UploadIcon } from "./icons";

type PlatformTab = "All" | Platform;
type DetailDialog = "add" | "share" | "rename" | "delete";

const PLATFORM_TABS: PlatformTab[] = ["All", ...PLATFORMS];

function shareUrl(token: string): string {
  const path = routes.sharedCollection(token);
  return typeof window === "undefined" ? path : `${window.location.origin}${path}`;
}

async function copyLink(token: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareUrl(token));
    toast.success("Link copied");
  } catch {
    toast.error("Could not copy the link");
  }
}

interface ShareModalProps {
  collection: CollectionView;
  onClose: () => void;
  onToggle: (shared: boolean) => void;
}

function ShareModal({ collection, onClose, onToggle }: ShareModalProps) {
  const { shareToken } = collection;
  const url = shareToken ? shareUrl(shareToken) : "";
  return (
    <Modal open onClose={onClose} title={`Share “${collection.name}”`} size="md">
      <div className="mt-1 flex items-center justify-between gap-4 rounded-xl border border-fc-line bg-fc-panel px-3.5 py-3">
        <span className="flex flex-col">
          <span className="text-sm font-medium text-fc-ink">Share with reviewers</span>
          <span className="text-xs text-fc-muted">{collection.shared ? "Anyone with the link can view this collection. Turning sharing off disables the link." : "Only you can see this collection."}</span>
        </span>
        <Switch checked={collection.shared} onChange={onToggle} label="Share with reviewers" />
      </div>
      {collection.shared && shareToken && (
        <>
          <div className="flex gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Share link</span>
              <input readOnly value={url} onFocus={(e) => e.target.select()} className="h-10 w-full rounded-[10px] border border-fc-field bg-fc-panel px-3 text-sm text-fc-ink-2 focus:border-fc-accent focus:shadow-fc-focus focus:outline-hidden" />
            </label>
            <Button onClick={() => copyLink(shareToken)}>
              <CopyIcon size={16} />
              Copy link
            </Button>
          </div>
        </>
      )}
      <div className="mt-2 flex justify-end">
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}

function RemovableCard({ item, onRemove }: { item: LibraryItem; onRemove: (item: LibraryItem) => void }) {
  return (
    <div className="group/card relative min-w-0">
      <AdCard item={item} />
      <button
        type="button"
        onClick={() => onRemove(item)}
        aria-label={`Remove “${item.hook}” from this collection`}
        title="Remove from collection"
        className="absolute right-2.5 top-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.92] text-fc-ink shadow-xs transition-opacity hover:bg-white focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent group-hover/card:opacity-100 [@media(hover:hover)]:opacity-0"
      >
        <CloseIcon size={14} strokeWidth={2} />
      </button>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading collection" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-[min(360px,80%)]" />
        <Skeleton className="h-3 w-[min(480px,90%)] bg-fc-skel" />
      </div>
      <div className="flex gap-2">
        {[64, 76, 88, 60, 80].map((w) => (
          <Skeleton key={w} className="h-[34px] rounded-full bg-fc-skel" style={{ width: w }} />
        ))}
      </div>
      <div className={CARD_GRID}>
        {Array.from({ length: 8 }, (_, i) => (
          <AdCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export default function CollectionDetail({ id }: { id: string }) {
  const router = useRouter();
  const { hydrated, getCollection, getItem, setInCollection, updateCollection, deleteCollection } = useWorkspace();
  const collection = getCollection(id);

  const [platform, setPlatform] = useState<PlatformTab>("All");
  const [sort, setSort] = useState<CollectionSort>("added");
  const [dialog, setDialog] = useState<DetailDialog | null>(null);
  const [leaving, setLeaving] = useState(false);
  const closeDialog = useCallback(() => setDialog(null), []);

  const items = useMemo(() => {
    if (!collection) return [];
    const list = collection.itemIds.map((itemId) => getItem(itemId)).filter((item): item is LibraryItem => Boolean(item));
    if (sort === "newest") list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    if (sort === "oldest") list.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
    return list;
  }, [collection, getItem, sort]);
  const visible = platform === "All" ? items : items.filter((i) => i.platform === platform);


  const removeItem = useCallback(
    (item: LibraryItem) => {
      setInCollection(id, item.id, false);
      toast((t) => (
        <span className="flex items-center gap-3 text-sm">
          Removed from collection
          <button
            type="button"
            className="font-medium text-fc-accent hover:text-fc-accent-hover"
            onClick={() => {
              setInCollection(id, item.id, true);
              toast.dismiss(t.id);
            }}
          >
            Undo
          </button>
        </span>
      ));
    },
    [id, setInCollection]
  );

  const toggleShared = useCallback((next: boolean) => updateCollection(id, { shared: next }), [id, updateCollection]);

  function confirmDelete() {
    if (!collection) return;
    const name = collection.name;
    setDialog(null);
    setLeaving(true);
    deleteCollection(id);
    toast.success(`Deleted “${name}”`);
    router.push(routes.collections);
  }

  const crumbs = [
    { label: "Discover", href: routes.library },
    { label: "Collections", href: routes.collections },
    { label: !hydrated || leaving ? "…" : collection ? collection.name : "Not found" },
  ];

  if (!hydrated || leaving) {
    return (
      <>
        <TopBar crumbs={crumbs} />
        <PageBody className="gap-6!">
          <DetailSkeleton />
        </PageBody>
      </>
    );
  }

  if (!collection) {
    return (
      <>
        <TopBar crumbs={crumbs} />
        <PageBody>
          <NotFoundState
            icon={<BookmarkIcon size={26} strokeWidth={1.6} />}
            title="Collection not found"
            action={<Button href={routes.collections}>Back to collections</Button>}
          >
            It may have been deleted, or the link is wrong.
          </NotFoundState>
        </PageBody>
      </>
    );
  }

  const count = collection.itemIds.length;
  const description = collectionDescription(collection);
  const meta = `${count} ${count === 1 ? "item" : "items"} · ${collection.updated}`;
  const menuItems: ActionMenuItem[] = [
    { label: "Rename", icon: <EditIcon size={16} className="text-fc-muted" />, onSelect: () => setDialog("rename") },
    { label: "Delete collection", icon: <TrashIcon size={16} />, danger: true, onSelect: () => setDialog("delete") },
  ];

  return (
    <>
      <TopBar
        crumbs={crumbs}
        action={
          <>
            <Button onClick={() => setDialog("add")} className="px-3.5">
              <PlusIcon size={16} strokeWidth={2} />
              Add items
            </Button>
            <Button variant="primary" onClick={() => setDialog("share")}>
              <UploadIcon size={16} />
              Share
            </Button>
            <ActionMenu label="More collection actions" items={menuItems} />
          </>
        }
        mobileAction={
          <>
            <IconButton label="Share" size={44} variant="ghost" className="rounded-xl" onClick={() => setDialog("share")}>
              <UploadIcon size={18} />
            </IconButton>
            <ActionMenu
              label="More collection actions"
              items={[{ label: "Add items", icon: <PlusIcon size={16} className="text-fc-muted" />, onSelect: () => setDialog("add") }, ...menuItems]}
            />
          </>
        }
      />
      <PageBody className="gap-6!">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <AccentTitle name={collection.name} description={description ? `${description} ${meta}` : meta} />
          {collection.shared ? (
            <button
              type="button"
              onClick={() => setDialog("share")}
              className="flex items-center gap-2.5 rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
            >
              <span className="inline-flex items-center gap-1.5 text-[13px] text-fc-muted hover:text-fc-ink">
                <CopyIcon size={14} />
                Link sharing on
              </span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-fc-muted">
              <LockIcon size={14} />
              Private
            </span>
          )}
        </div>

        {count === 0 ? (
          <EmptyState
            icon={<BookmarkIcon size={26} strokeWidth={1.6} />}
            title="This collection is empty"
            action={
              <>
                <Button variant="primary" onClick={() => setDialog("add")}>
                  <PlusIcon size={16} strokeWidth={2} />
                  Add items
                </Button>
                <Button href={routes.library}>Browse library</Button>
              </>
            }
          >
            Add posts from your library, or use Save on any card to drop it in here.
          </EmptyState>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
              <div className="-mx-4 flex min-w-0 flex-1 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0">
                <PillTabs label="Platform" options={PLATFORM_TABS} value={platform} onChange={setPlatform} className="flex-nowrap sm:flex-wrap" />
              </div>
              <SortMenu value={sort} options={COLLECTION_SORTS} onChange={setSort} />
            </div>
            {visible.length === 0 ? (
              <EmptyState
                icon={<BookmarkIcon size={26} strokeWidth={1.6} />}
                title={`No ${platform} posts here yet`}
                action={<Button onClick={() => setPlatform("All")}>Show all platforms</Button>}
              >
                This collection has {count} {count === 1 ? "item" : "items"} on other platforms.
              </EmptyState>
            ) : (
              <div className={CARD_GRID}>
                {visible.map((item) => (
                  <RemovableCard key={item.id} item={item} onRemove={removeItem} />
                ))}
              </div>
            )}
          </>
        )}
      </PageBody>

      <ItemPickerModal
        open={dialog === "add"}
        onClose={closeDialog}
        title={`Add to “${collection.name}”`}
        description="Pick posts from your library. Changes save as you go."
        selectedIds={collection.itemIds}
        onToggle={(itemId, inside) => setInCollection(id, itemId, inside)}
      />
      {dialog === "share" && <ShareModal collection={collection} onClose={closeDialog} onToggle={toggleShared} />}
      {dialog === "rename" && (
        <CollectionFormModal
          mode="rename"
          initial={{ name: collection.name, description }}
          onClose={closeDialog}
          onSubmit={({ name, description: nextDescription }) => {
            updateCollection(id, { name, description: nextDescription });
            setDialog(null);
          }}
        />
      )}
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={closeDialog}
        onConfirm={confirmDelete}
        title={`Delete “${collection.name}”?`}
        description={`The ${count} ${count === 1 ? "item stays" : "items stay"} in your library.${collection.shared ? " Its share link stops working." : ""}`}
      />
    </>
  );
}
