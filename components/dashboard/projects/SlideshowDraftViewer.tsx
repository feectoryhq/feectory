"use client";

import { useEffect, useState } from "react";
import type { SlideshowDraftBody } from "@/libs/mcp/schemas";
import { Modal, Tag, cx } from "../ui";
import { ChevronLeftIcon, ChevronRightIcon } from "../icons";
import SlideFrame from "../slideshows/SlideFrame";

interface SlideshowDraftViewerProps {
  title: string;
  body: SlideshowDraftBody;
  onClose: () => void;
}

const navButton =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-fc-field bg-white text-fc-ink transition-colors hover:bg-fc-panel focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent";

// A slideshow draft, slide by slide: the same slide card as the catalog
// viewer, with the note for the current slide and a thumbnail strip.
// ←/→ change slides; Escape closes (Modal).
export default function SlideshowDraftViewer({ title, body, onClose }: SlideshowDraftViewerProps) {
  const [idx, setIdx] = useState(0);
  const n = body.slides.length;
  const cur = body.slides[Math.min(idx, n - 1)];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || !n) return;
      if (e.key === "ArrowLeft") setIdx((i) => (i - 1 + n) % n);
      if (e.key === "ArrowRight") setIdx((i) => (i + 1) % n);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [n]);

  return (
    <Modal open onClose={onClose} title={title || "Slideshow draft"} description={<Tag className="h-[22px]">{body.platform}</Tag>} size="md">
      {cur ? (
        <div className="mt-2 flex flex-col items-center gap-4">
          <div className="flex w-full items-center justify-center gap-2 sm:gap-3">
            <button type="button" aria-label="Previous slide" onClick={() => setIdx((i) => (i - 1 + n) % n)} className={navButton}>
              <ChevronLeftIcon size={18} strokeWidth={1.8} />
            </button>
            <SlideFrame
              aria-live="polite"
              aria-label={`Slide ${idx + 1} of ${n}`}
              role="group"
              aria-roledescription="slide"
              className="max-w-[280px]"
              text={cur.text}
              bg={cur.bg}
              index={idx + 1}
              count={n}
              tag={cur.role}
            />
            <button type="button" aria-label="Next slide" onClick={() => setIdx((i) => (i + 1) % n)} className={navButton}>
              <ChevronRightIcon size={18} strokeWidth={1.8} />
            </button>
          </div>
          {cur.note && <p className="m-0 w-full rounded-xl border border-fc-line bg-fc-panel px-4 py-3 text-sm leading-[21px] text-fc-ink-2">{cur.note}</p>}
          <div role="group" aria-label="All slides" className="grid w-full grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-1.5">
            {body.slides.map((s, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === idx ? "true" : undefined}
                onClick={() => setIdx(i)}
                className={cx(
                  "rounded-md border-2 p-0 text-[11px] font-semibold text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
                  i === idx ? "border-fc-accent" : "border-transparent hover:border-fc-accent-line"
                )}
                style={{ aspectRatio: "3 / 4", background: s.bg }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          {body.caption && (
            <p className="m-0 w-full whitespace-pre-line text-[13px] leading-5 text-fc-ink-3">
              <span className="font-semibold text-fc-ink-2">Caption: </span>
              {body.caption}
            </p>
          )}
        </div>
      ) : (
        <p className="m-0 text-sm text-fc-muted">This draft has no slides.</p>
      )}
    </Modal>
  );
}
