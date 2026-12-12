"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { buildAdDetail, hasBreakdown } from "@/libs/dashboard/ad-detail";
import { routes } from "@/libs/dashboard/routes";
import type { LibraryItem } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar, displayName, type Crumb } from "../AppShell";
import SavePopover from "../SavePopover";
import Timeline from "../Timeline";
import { getAppProfile } from "../apps/app-profiles";
import { useCatalog } from "../CatalogContext";
import { Button, EmptyState, SectionLabel, Skeleton, Tag, Textarea, buttonClass, cx, useOutsideClose } from "../ui";
import { BookmarkIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, CopyIcon, ExternalIcon, LibraryIcon, PlusIcon } from "../icons";
import { FolderPlusIcon, MoreFilledIcon } from "./icons";
import VideoPlayer, { usePlayback, useVideoPlayback } from "./VideoPlayer";
import UseInProjectMenu from "./UseInProjectMenu";

// Pasted links whose platform wasn't recognised ("Link") have no fallback.
const PLATFORM_URLS: Partial<Record<LibraryItem["platform"], string>> = {
  TikTok: "https://www.tiktok.com",
  Instagram: "https://www.instagram.com",
  Meta: "https://www.facebook.com/ads/library",
  YouTube: "https://www.youtube.com",
};

const NOTES_KEY = "feectory.adNotes.v1";

// Height of the mobile bottom tab bar in AppShell, so the action bar sits on top of it.
const TAB_BAR_OFFSET = "calc(54px + max(18px, env(safe-area-inset-bottom)))";

interface SavedNote {
  text: string;
  by: string;
  at: string;
}

type SavePlacement = "header" | "bar";

/** Formats a YYYY-MM-DD day (or the day of a full ISO timestamp); empty if it isn't a date. */
function formatCollected(iso: string): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(iso)?.[0];
  const date = day ? new Date(`${day}T00:00:00Z`) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function originalUrl(item: LibraryItem): string | null {
  return item.sourceUrl || PLATFORM_URLS[item.platform] || null;
}

/* ---------- Header pieces ---------- */

function NavSquare({ href, label, children }: { href: string | null; label: string; children?: ReactNode }) {
  const cls =
    "inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-fc-field bg-white transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent";
  if (!href) {
    return (
      <button type="button" aria-label={label} title={label} disabled className={cx(cls, "cursor-not-allowed text-fc-faint")}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} aria-label={label} title={label} className={cx(cls, "text-fc-ink-2 hover:bg-fc-panel")}>
      {children}
    </Link>
  );
}

function MobileMoreMenu({ item, prevHref, nextHref }: { item: LibraryItem; prevHref: string | null; nextHref: string | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  const url = originalUrl(item);
  const itemCls = "flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-fc-ink no-underline hover:bg-fc-chip focus-visible:bg-fc-chip focus-visible:outline-hidden";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-fc-ink-2 hover:bg-fc-chip focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
      >
        <MoreFilledIcon size={18} />
      </button>
      {open && (
        <div role="menu" aria-label="More actions" className="absolute right-0 top-full z-40 mt-1 w-[220px] rounded-[14px] border border-fc-field bg-white p-1.5 shadow-fc-pop">
          {url && (
            <a role="menuitem" href={url} target="_blank" rel="noopener noreferrer" className={itemCls} onClick={close}>
              <ExternalIcon size={16} className="text-fc-muted" />
              Open original
            </a>
          )}
          {prevHref && (
            <Link role="menuitem" href={prevHref} className={itemCls} onClick={close}>
              <ChevronLeftIcon size={16} className="text-fc-muted" />
              Previous ad
            </Link>
          )}
          {nextHref && (
            <Link role="menuitem" href={nextHref} className={itemCls} onClick={close}>
              <ChevronRightIcon size={16} className="text-fc-muted" />
              Next ad
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Save popover anchor ---------- */

interface SaveAnchorProps {
  itemId: string;
  open: boolean;
  onClose: () => void;
  placement?: "below" | "above";
  className?: string;
  children?: ReactNode;
}

// Wraps a trigger and the SavePopover so clicks on the trigger don't count as "outside".
function SaveAnchor({ itemId, open, onClose, placement = "below", className, children }: SaveAnchorProps) {
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, onClose, open);
  return (
    <div ref={ref} className={cx("relative", className)}>
      {children}
      {open && (
        <div className={cx("absolute z-30", placement === "above" ? "bottom-full left-0 mb-2" : "left-0 top-12")}>
          <SavePopover itemId={itemId} onClose={onClose} />
        </div>
      )}
    </div>
  );
}

/* ---------- Notes ---------- */

function readNotes(): Record<string, SavedNote | undefined> {
  try {
    return JSON.parse(window.localStorage.getItem(NOTES_KEY) || "{}");
  } catch {
    return {};
  }
}

function Notes({ itemId, defaultNote }: { itemId: string; defaultNote: string }) {
  const { user } = useWorkspace();
  const [note, setNote] = useState(defaultNote);
  const [meta, setMeta] = useState<SavedNote | null>(null);

  useEffect(() => {
    const saved = readNotes()[itemId];
    if (saved) {
      setNote(saved.text);
      setMeta(saved);
    }
  }, [itemId]);

  function save(text: string) {
    setNote(text);
    const entry: SavedNote = { text, by: displayName(user), at: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }) };
    setMeta(entry);
    try {
      window.localStorage.setItem(NOTES_KEY, JSON.stringify({ ...readNotes(), [itemId]: entry }));
    } catch {
      // Storage blocked: the note lives for this visit only.
    }
  }

  return (
    <section aria-labelledby="ad-notes" className="flex flex-col gap-2.5">
      <h2 id="ad-notes" className="m-0 text-[15px] font-semibold">
        Notes
      </h2>
      <label className="block">
        <span className="sr-only">Notes</span>
        <Textarea rows={4} value={note} onChange={(e) => save(e.target.value)} placeholder="What would you borrow from this ad?" />
      </label>
      <span className="text-xs text-fc-muted">{meta ? `Edited by ${meta.by} · ${meta.at}` : "Visible to your workspace"}</span>
    </section>
  );
}

/* ---------- States ---------- */

function crumbsFor(label: string): Crumb[] {
  return [{ label: "Discover", href: routes.library }, { label: "Library", href: routes.library }, { label }];
}

function LoadingDetail() {
  return (
    <>
      <TopBar crumbs={crumbsFor("Loading…")} />
      <div aria-busy="true" aria-label="Loading ad" className="flex w-full max-w-[1180px] flex-col gap-6 px-4 pb-28 pt-4 md:flex-row md:gap-10 md:px-6 md:pt-8 lg:px-10">
        <div className="w-full rounded-2xl bg-fc-skel md:w-[400px]" style={{ aspectRatio: "9 / 16" }} />
        <div className="flex flex-1 flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 animate-pulse rounded-[10px] bg-fc-skel-2" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-7 w-[80%]" />
          <Skeleton className="h-7 w-[55%]" />
          <div className="mt-4 h-32 w-full animate-pulse rounded-[14px] bg-fc-skel" />
        </div>
      </div>
    </>
  );
}

function NotFound() {
  return (
    <>
      <TopBar crumbs={crumbsFor("Not found")} />
      <div className="flex w-full max-w-[1180px] flex-col px-4 pb-28 pt-5 md:px-6 md:pb-16 md:pt-9 lg:px-10">
        <EmptyState
          icon={<LibraryIcon size={26} strokeWidth={1.6} />}
          title="This ad isn’t in your library"
          action={
            <Button variant="primary" href={routes.library}>
              Back to Library
            </Button>
          }
        >
          It may have been removed, or the link is wrong. Everything you’ve collected is in the Library.
        </EmptyState>
      </div>
    </>
  );
}

/* ---------- Page ---------- */

function HookHeading({ hook, accent }: { hook: string; accent: string }) {
  const at = accent ? hook.lastIndexOf(accent) : -1;
  return (
    <h1 className="m-0 text-[22px] font-semibold [overflow-wrap:anywhere] leading-[29px] tracking-[-0.02em] md:text-[28px] md:leading-9">
      “
      {at === -1 ? (
        hook
      ) : (
        <>
          {hook.slice(0, at)}
          <span className="font-accent text-[27px] font-normal italic text-fc-accent md:text-[34px]">{accent}</span>
          {hook.slice(at + accent.length)}
        </>
      )}
      ”
    </h1>
  );
}

function AdDetail({ item }: { item: LibraryItem }) {
  const { items, collections, isSaved } = useWorkspace();
  const { itemNotes, appNotes, getApp } = useCatalog();
  const detail = useMemo(() => buildAdDetail(item, itemNotes[item.id]), [item, itemNotes]);
  const showBreakdown = hasBreakdown(detail);
  const hosted = item.media?.type === "hosted";
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const simulated = usePlayback(detail.duration);
  const real = useVideoPlayback(video, detail.duration);
  const playback = hosted ? real : simulated;
  const duration = hosted ? real.duration : detail.duration;
  const [saveOpen, setSaveOpen] = useState<SavePlacement | null>(null);
  const [copied, setCopied] = useState(false);
  const closeSave = useCallback(() => setSaveOpen(null), []);

  const app = item.appSlug ? getApp(item.appSlug) : null;
  const appItems = useMemo(() => items.filter((i) => i.appSlug && i.appSlug === item.appSlug), [items, item.appSlug]);
  const profile = app ? getAppProfile(app, appItems, appNotes[app.slug]) : null;

  const ordered = useMemo(() => [...items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), [items]);
  const index = ordered.findIndex((i) => i.id === item.id);
  const prevHref = index > 0 ? routes.item(ordered[index - 1].id) : null;
  const nextHref = index >= 0 && index < ordered.length - 1 ? routes.item(ordered[index + 1].id) : null;

  const inCollections = collections.filter((c) => c.itemIds.includes(item.id));
  const subtitle = detail.transcript.find((l) => playback.time >= l.start && playback.time < l.end)?.text;
  const saved = isSaved(item.id);
  const url = originalUrl(item);

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  async function copyHook() {
    try {
      await navigator.clipboard.writeText(item.hook);
      setCopied(true);
      toast.success("Hook copied");
    } catch {
      toast.error("Couldn't copy. Select the hook and copy it instead.");
    }
  }

  function openSaveFromCollections() {
    const desktop = typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
    setSaveOpen(desktop ? "header" : "bar");
  }

  const copyLabel = copied ? "Hook copied" : "Copy hook";

  return (
    <>
      <TopBar
        crumbs={crumbsFor(`${item.app} · ${item.platform}`)}
        action={
          <>
            <NavSquare href={prevHref} label="Previous ad">
              <ChevronLeftIcon size={16} strokeWidth={1.8} />
            </NavSquare>
            <NavSquare href={nextHref} label="Next ad">
              <ChevronRightIcon size={16} strokeWidth={1.8} />
            </NavSquare>
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-fc-ink-2 no-underline transition-colors hover:bg-fc-chip hover:text-fc-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
              >
                Open original
                <ExternalIcon size={14} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </>
        }
        mobileAction={
          <>
            <button
              type="button"
              aria-label={copyLabel}
              title={copyLabel}
              onClick={copyHook}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-fc-ink-2 hover:bg-fc-chip focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
            >
              {copied ? <CheckIcon size={18} /> : <CopyIcon size={18} />}
            </button>
            <MobileMoreMenu item={item} prevHref={prevHref} nextHref={nextHref} />
          </>
        }
      />

      <div className="w-full max-w-[1180px] px-4 pb-[184px] pt-1 md:px-6 md:pb-16 md:pt-8 lg:px-10">
        <Link href={routes.library} className="-ml-2 mb-1 inline-flex h-11 items-center gap-1 px-2 text-[15px] font-medium text-fc-ink no-underline md:hidden">
          <ChevronLeftIcon size={20} strokeWidth={1.8} />
          Library
        </Link>

        <div className="flex flex-col gap-[22px] md:flex-row md:flex-wrap md:items-start md:gap-10">
          {/* Player */}
          <div className="flex min-w-0 flex-col gap-3 md:min-w-[280px] md:flex-[0_1_400px]">
            <VideoPlayer item={item} duration={duration} playback={playback} subtitle={subtitle} videoRef={setVideo} />
            <p className="m-0 hidden text-xs text-fc-muted md:block">
              {item.advertiser && `By ${item.advertiser} · `}
              Collected {formatCollected(item.publishedAt)}
              {detail.specs && ` · ${detail.specs}`}
            </p>
          </div>

          {/* Analysis */}
          <div className="flex min-w-0 flex-col gap-[22px] md:flex-[1_1_420px] md:gap-7">
            <div className="flex flex-col gap-3 md:gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-sm font-bold text-white md:h-9 md:w-9 md:rounded-[10px] md:text-[15px]"
                  style={{ background: item.appColor }}
                >
                  {item.initial}
                </span>
                <span className="flex min-w-0 flex-col">
                  {app ? (
                    <Link href={routes.app(app.slug)} className="text-[15px] font-semibold text-fc-ink no-underline hover:text-fc-accent-ink">
                      {item.app}
                    </Link>
                  ) : (
                    <span className="truncate text-[15px] font-semibold">{item.app}</span>
                  )}
                  <span className="text-xs text-fc-muted">
                    {profile ? (
                      <>
                        {profile.kind}
                        <span className="hidden md:inline"> · {profile.stores.join(", ")}</span>
                      </>
                    ) : item.pending ? (
                      "Pending import"
                    ) : (
                      item.format
                    )}
                  </span>
                </span>
                <span className="flex-1" />
                <span className="flex flex-wrap gap-2">
                  <Tag>{item.platform}</Tag>
                  <Tag>{item.format}</Tag>
                  {item.duration && <Tag className="hidden md:inline-flex">{item.duration}</Tag>}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <SectionLabel as="span">Hook</SectionLabel>
                <HookHeading hook={item.hook} accent={item.pending ? "" : detail.hookAccent} />
              </div>

              <div className="hidden flex-wrap gap-2 md:flex">
                <SaveAnchor itemId={item.id} open={saveOpen === "header"} onClose={closeSave}>
                  <Button
                    variant={saveOpen === "header" ? "selected" : "secondary"}
                    aria-expanded={saveOpen === "header"}
                    aria-haspopup="dialog"
                    onClick={() => setSaveOpen((o) => (o === "header" ? null : "header"))}
                  >
                    <BookmarkIcon size={16} strokeWidth={1.8} filled={saved} />
                    Save to collection
                  </Button>
                </SaveAnchor>
                <UseInProjectMenu item={item} triggerClassName={buttonClass({ variant: "primary" })}>
                  <FolderPlusIcon size={16} />
                  Use in project
                </UseInProjectMenu>
                <button
                  type="button"
                  aria-label={copyLabel}
                  title={copyLabel}
                  onClick={copyHook}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-fc-ink-3 transition-colors hover:bg-fc-chip focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
                >
                  {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                </button>
              </div>
            </div>

            {item.pending ? (
              <section className="flex flex-col gap-2 rounded-[14px] border border-fc-line bg-fc-panel p-4 md:px-[22px] md:py-5">
                <h2 className="m-0 text-[15px] font-semibold">Import queued</h2>
                <p className="m-0 text-sm leading-[21px] text-fc-ink-2">
                  We’re pulling in the video, caption and app details. The structure breakdown and notes on why it works appear here once it’s processed.
                </p>
              </section>
            ) : !showBreakdown ? (
              <section className="flex flex-col gap-2 rounded-[14px] border border-fc-line bg-fc-panel p-4 md:px-[22px] md:py-5">
                <h2 className="m-0 text-[15px] font-semibold">No breakdown yet</h2>
                <p className="m-0 text-sm leading-[21px] text-fc-ink-2">
                  We haven’t written up why this one works or how it’s structured. You can still save it, use it in a project and keep your own notes.
                </p>
              </section>
            ) : (
              <>
                <section aria-labelledby="ad-why" className="flex flex-col gap-2 rounded-[14px] border border-fc-line bg-fc-panel p-4 md:gap-3 md:px-[22px] md:py-5">
                  <h2 id="ad-why" className="m-0 text-[15px] font-semibold">
                    Why it works
                  </h2>
                  <p className="m-0 text-sm leading-[21px] text-fc-ink-2 md:leading-[22px]">{detail.why.summary}</p>
                  <ul className="m-0 hidden list-none flex-col gap-2 p-0 text-sm leading-[21px] text-fc-ink-2 md:flex">
                    {detail.why.points.map((point) => (
                      <li key={point} className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fc-accent" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </section>

                <section aria-labelledby="ad-structure" className="flex flex-col gap-3 md:gap-3.5">
                  <div className="flex items-baseline justify-between">
                    <h2 id="ad-structure" className="m-0 text-[15px] font-semibold">
                      Structure
                    </h2>
                    <span className="hidden text-xs text-fc-muted md:inline">{detail.slides ? `${detail.slides} slides` : `${detail.duration} seconds`}</span>
                  </div>
                  <Timeline segments={detail.segments} duration={duration} time={playback.time} onSeek={playback.seek} />
                </section>
              </>
            )}

            <div className="grid grid-cols-1 gap-[22px] sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))] md:gap-5">
              <section aria-labelledby="ad-collections" className="flex flex-col gap-2.5 sm:order-2">
                <h2 id="ad-collections" className="m-0 text-[15px] font-semibold">
                  In collections
                </h2>
                <div className="flex flex-wrap gap-2">
                  {inCollections.length === 0 && <span className="inline-flex h-8 items-center text-[13px] text-fc-muted">Not in a collection yet.</span>}
                  {inCollections.map((c) => (
                    <Link
                      key={c.id}
                      href={routes.collection(c.id)}
                      className="inline-flex h-8 max-w-full items-center rounded-full border border-fc-field px-3 text-[13px] font-medium text-fc-ink-2 no-underline transition-colors hover:bg-fc-panel focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
                    >
                      <span className="truncate">{c.name}</span>
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={openSaveFromCollections}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-[#D0D0D8] px-2.5 text-[13px] font-medium text-fc-accent transition-colors hover:bg-fc-accent-soft focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
                  >
                    <PlusIcon size={14} />
                    Add<span className="sr-only"> to a collection</span>
                  </button>
                </div>
              </section>
              <div className="sm:order-1">
                <Notes itemId={item.id} defaultNote={detail.note} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Phone action bar, above the bottom tab bar. */}
      <div className="fixed inset-x-0 z-20 flex gap-2 border-t border-fc-line bg-white px-4 py-3 md:hidden" style={{ bottom: TAB_BAR_OFFSET }}>
        <SaveAnchor itemId={item.id} open={saveOpen === "bar"} onClose={closeSave} placement="above" className="flex-1">
          <button
            type="button"
            aria-expanded={saveOpen === "bar"}
            aria-haspopup="dialog"
            onClick={() => setSaveOpen((o) => (o === "bar" ? null : "bar"))}
            className={cx(
              "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border text-[15px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
              saveOpen === "bar" || saved ? "border-fc-accent-line bg-fc-accent-tint text-fc-accent-ink" : "border-fc-field bg-white text-fc-ink"
            )}
          >
            <BookmarkIcon size={16} strokeWidth={1.8} filled={saved} />
            {saved ? "Saved" : "Save"}
          </button>
        </SaveAnchor>
        <UseInProjectMenu
          item={item}
          placement="above"
          align="right"
          className="flex-[1.4]"
          triggerClassName="inline-flex h-12 w-full items-center justify-center rounded-xl border border-fc-accent bg-fc-accent text-[15px] font-medium text-white transition-colors hover:bg-fc-accent-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
        >
          Use in project
        </UseInProjectMenu>
      </div>
    </>
  );
}

export default function AdDetailView({ id }: { id: string }) {
  const { getItem, hydrated } = useWorkspace();
  const item = getItem(id);
  if (item) return <AdDetail item={item} />;
  // Links added in this browser only exist once local state has loaded.
  return hydrated ? <NotFound /> : <LoadingDetail />;
}
