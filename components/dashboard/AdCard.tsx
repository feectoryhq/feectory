"use client";

import Link from "next/link";
import { hasMediaVariant, mediaPath } from "@/libs/catalog/media";
import { routes } from "@/libs/dashboard/routes";
import type { LibraryItem } from "@/types/dashboard";
import { useWorkspace } from "./WorkspaceProvider";
import { AppBadge, Skeleton, Tag, cx } from "./ui";
import { BookmarkIcon, PlayIcon } from "./icons";

export function SaveToggle({ itemId, className }: { itemId: string; className?: string }) {
  const { isSaved, toggleSaved } = useWorkspace();
  const saved = isSaved(itemId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => toggleSaved(itemId)}
      className={cx(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
        saved ? "border-fc-accent-line bg-fc-accent-tint text-fc-accent-ink" : "border-fc-field bg-white text-fc-ink-2 hover:bg-fc-panel",
        className
      )}
    >
      <BookmarkIcon size={14} strokeWidth={1.8} filled={saved} />
      {saved ? "Saved" : "Save"}
    </button>
  );
}

interface VideoThumbProps {
  item: LibraryItem;
  ratio?: string;
  showKind?: boolean;
  /** Show the play button (off where the video can't be played, like shared collections). */
  showPlay?: boolean;
  className?: string;
  captionClass?: string;
}

// Video thumbnail: the item's thumbnail image when it has one, otherwise a
// coloured frame with the caption; plus a play button and the length.
export function VideoThumb({ item, ratio = "4 / 5", showKind = true, showPlay = true, className, captionClass = "text-[17px] leading-[23px]" }: VideoThumbProps) {
  const thumb = hasMediaVariant(item, "thumb");
  return (
    <div className={cx("relative block overflow-hidden", className)} style={{ aspectRatio: ratio, background: item.bg }}>
      {thumb && (
        // A plain <img>: the route redirects to a short-lived signed link, which the image optimiser can't cache.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaPath(item.id, "thumb")} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {showKind && (
        <span className="absolute left-2.5 top-2.5 inline-flex h-[22px] items-center rounded-full bg-white/[0.92] px-2 text-[11px] font-semibold text-fc-ink">
          {item.pending ? "Queued" : item.kind}
        </span>
      )}
      {!thumb && (
        <span className={cx("absolute left-5 right-5 top-[22%] line-clamp-4 text-center font-semibold tracking-[-0.01em] text-white", captionClass)}>{item.caption}</span>
      )}
      {showPlay && (
        <span aria-hidden="true" className="absolute left-1/2 top-[58%] -ml-6 -mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.92] text-fc-ink transition-transform group-hover:scale-105">
          <PlayIcon size={18} />
        </span>
      )}
      {item.duration && (
        <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/55 px-[7px] py-[3px] text-[11px] font-semibold tabular-nums text-white">{item.duration}</span>
      )}
    </div>
  );
}

export default function AdCard({ item }: { item: LibraryItem }) {
  return (
    <article className="group flex w-full flex-col overflow-hidden rounded-[14px] border border-fc-line bg-white transition-shadow hover:shadow-fc-hover">
      <Link href={routes.item(item.id)} aria-label={`Open ${item.kind.toLowerCase()} from ${item.app}`} className="block">
        <VideoThumb item={item} captionClass="text-sm leading-5 sm:text-[17px] sm:leading-[23px]" />
      </Link>
      <div className="flex flex-col gap-2.5 px-3 pb-3 pt-3 sm:px-3.5 sm:pt-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <AppBadge initial={item.initial} color={item.appColor} />
          <span className="truncate text-[13px] font-medium text-fc-ink-2">{item.app}</span>
          <Tag className="ml-auto hidden h-[22px] sm:inline-flex">{item.platform}</Tag>
        </div>
        <p className="m-0 truncate text-sm font-medium leading-5">“{item.hook}”</p>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs text-fc-muted">
            {item.format} · {item.date}
          </span>
          <SaveToggle itemId={item.id} />
        </div>
      </div>
    </article>
  );
}

export function AdCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[14px] border border-fc-line bg-white">
      <div className="bg-fc-skel" style={{ aspectRatio: "4 / 5" }} />
      <div className="flex flex-col gap-3 p-3.5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-[22px] w-[22px]" />
          <Skeleton className="h-2.5 w-[72px]" />
          <Skeleton className="ml-auto h-[18px] w-[52px] bg-fc-skel" />
        </div>
        <Skeleton className="h-3 w-[92%]" />
        <div className="flex justify-between">
          <Skeleton className="h-2.5 w-16 bg-fc-skel" />
          <Skeleton className="h-7 w-16 rounded-lg bg-fc-skel" />
        </div>
      </div>
    </div>
  );
}
