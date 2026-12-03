"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { getSlideshow } from "@/libs/dashboard/slideshows-data";
import { routes } from "@/libs/dashboard/routes";
import SavePopover from "../SavePopover";
import { AppBadge, Button, Tag, cx, useOutsideClose } from "../ui";
import { BookmarkIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "../icons";
import UseInProjectModal, { SavedToast, type SavedProject } from "../hooks/UseInProjectModal";
import SlideshowsView from "./SlideshowsView";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])';

function isTyping(el: EventTarget | null): boolean {
  return el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

interface SaveToCollectionProps {
  itemId?: string;
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
}

function SaveToCollection({ itemId, open, setOpen }: SaveToCollectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useOutsideClose(ref, close, open);

  if (!itemId) {
    return (
      <Button disabled aria-describedby="ss-save-note">
        <BookmarkIcon size={16} strokeWidth={1.8} />
        Save to collection
      </Button>
    );
  }
  return (
    <div ref={ref} className="relative">
      <Button aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
        <BookmarkIcon size={16} strokeWidth={1.8} />
        Save to collection
      </Button>
      {open && <SavePopover itemId={itemId} onClose={close} className="absolute bottom-full left-0 z-10 mb-2" />}
    </div>
  );
}

// Dialog over the Slideshows grid: the slide on the left, notes and thumbnails on the right.
export default function SlideshowViewer({ id }: { id: string }) {
  // The page only renders this for ids that exist (it calls notFound() otherwise).
  const show = getSlideshow(id)!;
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const [saveOpen, setSaveOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [toast, setToast] = useState<SavedProject | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const n = show.slides.length;
  const cur = show.slides[idx];
  const prev = useCallback(() => setIdx((i) => (i - 1 + n) % n), [n]);
  const next = useCallback(() => setIdx((i) => (i + 1) % n), [n]);
  const close = useCallback(() => router.push(routes.slideshows), [router]);
  const closeProject = useCallback(() => setProjectOpen(false), []);
  const dismissToast = useCallback(() => setToast(null), []);
  const overlayOpen = saveOpen || projectOpen;

  // Lock page scroll and move focus into the dialog.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // ←/→ change slides, Escape closes, Tab stays inside the dialog.
  useEffect(() => {
    if (overlayOpen) return undefined;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        close();
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !isTyping(e.target)) {
        e.preventDefault();
        (e.key === "ArrowLeft" ? prev : next)();
      } else if (e.key === "Tab" && dialogRef.current) {
        const els = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [overlayOpen, close, prev, next]);

  return (
    <>
      {/* Next's React types declare `inert` as a boolean, but React 18 only passes it
          to the DOM as a string attribute, so keep the empty-string value. */}
      <div inert={"" as unknown as boolean} aria-hidden="true">
        <SlideshowsView />
      </div>

      <div
        className="fixed inset-0 z-50 overflow-y-auto bg-[rgba(23,23,28,0.48)] sm:px-6 sm:py-[72px]"
        onMouseDown={(e) => e.target === e.currentTarget && close()}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ss-title"
          tabIndex={-1}
          className="mx-auto flex min-h-full w-full max-w-[960px] flex-wrap overflow-hidden bg-white text-fc-ink shadow-[0_24px_64px_rgba(23,23,40,0.22),0_2px_8px_rgba(23,23,40,0.08)] outline-none sm:min-h-0 sm:rounded-[18px]"
        >
          {/* Slide stage */}
          <div className="box-border flex min-w-0 flex-[1_1_440px] flex-col items-center gap-5 bg-[#F7F7F8] px-4 py-6 sm:p-8">
            <div className="flex w-full items-center justify-center gap-2 sm:gap-4">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={prev}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-fc-field bg-white text-fc-ink transition-colors hover:bg-fc-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent"
              >
                <ChevronLeftIcon size={18} strokeWidth={1.8} />
              </button>
              <div
                aria-live="polite"
                aria-label={`Slide ${idx + 1} of ${n}`}
                role="group"
                aria-roledescription="slide"
                onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
                onTouchEnd={(e) => {
                  if (touchX.current == null) return;
                  const dx = e.changedTouches[0].clientX - touchX.current;
                  touchX.current = null;
                  if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
                }}
                className="relative box-border flex w-full max-w-[360px] flex-col justify-between rounded-[14px] p-5 sm:p-7"
                style={{ aspectRatio: "3 / 4", background: cur.bg }}
              >
                <span className="text-xs font-semibold text-white/85">
                  {idx + 1} / {n}
                </span>
                <span className="whitespace-pre-line text-[22px] font-bold leading-7 tracking-[-0.01em] text-white sm:text-[26px] sm:leading-8">{cur.text}</span>
                <span className="text-xs text-white/85">{show.handle}</span>
              </div>
              <button
                type="button"
                aria-label="Next slide"
                onClick={next}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-fc-field bg-white text-fc-ink transition-colors hover:bg-fc-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent"
              >
                <ChevronRightIcon size={18} strokeWidth={1.8} />
              </button>
            </div>
            <div aria-hidden="true" className="flex gap-1.5">
              {show.slides.map((s, i) => (
                <span key={i} className={cx("h-1.5 rounded-full transition-[width] motion-reduce:transition-none", i === idx ? "w-[18px] bg-fc-accent" : "w-1.5 bg-[#D0D0D8]")} />
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="box-border flex min-w-0 flex-[1_1_340px] flex-col gap-5 px-5 pb-7 pt-6 sm:px-7">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex items-center gap-2 text-[13px] text-fc-ink-3">
                  <AppBadge initial={show.initial} color={show.c1} size={22} />
                  <Link href={routes.app(show.appSlug)} className="text-fc-ink-3 no-underline hover:text-fc-ink hover:underline">
                    {show.app}
                  </Link>
                  <Tag className="h-[22px]">{show.platform}</Tag>
                </div>
                <h2 id="ss-title" className="m-0 text-xl font-semibold leading-[27px] tracking-[-0.01em]">
                  {show.title}
                </h2>
              </div>
              <Link
                href={routes.slideshows}
                aria-label="Close"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-fc-ink-3 hover:bg-fc-chip hover:text-fc-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent"
              >
                <CloseIcon size={18} strokeWidth={1.8} />
              </Link>
            </div>

            <div className="flex flex-col gap-1.5 rounded-xl border border-fc-line bg-fc-panel px-4 py-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-fc-accent-ink">{cur.role}</span>
              <span className="text-sm leading-[21px] text-fc-ink-2">{cur.note}</span>
            </div>

            <div className="flex flex-col gap-2.5">
              <span id="ss-all" className="text-[13px] font-semibold">
                All slides
              </span>
              <div role="group" aria-labelledby="ss-all" className="grid grid-cols-6 gap-1.5">
                {show.slides.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Go to slide ${i + 1}`}
                    aria-current={i === idx ? "true" : undefined}
                    onClick={() => setIdx(i)}
                    className={cx(
                      "rounded-md border-2 p-0 text-[11px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-1",
                      i === idx ? "border-fc-accent" : "border-transparent hover:border-fc-accent-line"
                    )}
                    style={{ aspectRatio: "3 / 4", background: s.bg }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <SaveToCollection itemId={show.itemId} open={saveOpen} setOpen={setSaveOpen} />
                <Button variant="primary" onClick={() => setProjectOpen(true)}>
                  Use in project
                </Button>
              </div>
              {!show.itemId && (
                <p id="ss-save-note" className="m-0 text-xs text-fc-muted">
                  Collections hold Library items. This slideshow isn’t in your Library yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <UseInProjectModal
        open={projectOpen}
        onClose={closeProject}
        field="slideshowIds"
        refId={show.id}
        title="Use in project"
        description={`Add “${show.title}” as a reference in one of your projects.`}
        onSaved={setToast}
      />
      <SavedToast toast={toast} onDismiss={dismissToast} />
    </>
  );
}
