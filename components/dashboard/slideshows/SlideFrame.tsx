import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "../ui";

interface SlideFrameProps extends HTMLAttributes<HTMLDivElement> {
  text: string;
  bg: string;
  /** 1-based position. */
  index: number;
  count: number;
  /** Bottom line, e.g. the account handle. */
  footer?: ReactNode;
  /** Small tag for the slide's role in the sequence (drafts show it on the slide). */
  tag?: string;
}

// One slide as a 3:4 card: position, text and footer on the slide colour.
// Shared by the catalog's SlideshowViewer and the project page's slideshow drafts.
export default function SlideFrame({ text, bg, index, count, footer, tag, className, style, ...rest }: SlideFrameProps) {
  return (
    <div
      className={cx("relative box-border flex w-full max-w-[360px] flex-col justify-between rounded-[14px] p-5 sm:p-7", className)}
      style={{ aspectRatio: "3 / 4", background: bg, ...style }}
      {...rest}
    >
      <span className="flex items-center justify-between gap-2 text-xs font-semibold text-white/85">
        <span>
          {index} / {count}
        </span>
        {tag && <span className="truncate rounded-full bg-white/20 px-2 py-0.5 text-[10px] uppercase tracking-[0.06em]">{tag}</span>}
      </span>
      <span className="whitespace-pre-line wrap-break-word text-[22px] font-bold leading-7 tracking-[-0.01em] text-white sm:text-[26px] sm:leading-8">{text}</span>
      <span className="text-xs text-white/85">{footer}</span>
    </div>
  );
}
