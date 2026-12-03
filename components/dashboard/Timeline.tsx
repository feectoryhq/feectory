"use client";

import type { MouseEvent } from "react";
import { cx } from "./ui";

/** One block of a timeline, in seconds. `short` is the compact row text used on phones. */
export interface TimelineSegment {
  label: string;
  start: number;
  end: number;
  text: string;
  short?: string;
}

interface Tone {
  bg: string;
  fg: string;
  line?: string;
}

// Segment colours, cycled in order (Hook, Problem, Demo, CTA, …).
const TONES: Tone[] = [
  { bg: "#5B5BD6", fg: "#FFFFFF" },
  { bg: "#9B9BE8", fg: "#17173F" },
  { bg: "#D4D4F6", fg: "#2A2A6B", line: "#B9B9EE" },
  { bg: "#2E2E7A", fg: "#FFFFFF" },
  { bg: "#7676DE", fg: "#FFFFFF" },
  { bg: "#B9B9EE", fg: "#2A2A6B" },
];

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function activeSegmentIndex(segments: TimelineSegment[], time: number): number {
  const i = segments.findIndex((s) => time >= s.start && time < s.end);
  if (i !== -1) return i;
  return time >= (segments[segments.length - 1]?.end ?? 0) ? segments.length - 1 : 0;
}

function segmentRadius(i: number, count: number): string {
  if (count === 1) return "6px";
  if (i === 0) return "6px 2px 2px 6px";
  if (i === count - 1) return "2px 6px 6px 2px";
  return "2px";
}

interface TimelineProps {
  segments: TimelineSegment[];
  duration?: number;
  time?: number;
  onSeek?: (seconds: number) => void;
  ticks?: number;
  showRows?: boolean;
  label?: string;
  className?: string;
}

// Structure-by-seconds bar with a playhead, time ticks and one row per segment.
// segments: [{ label, start, end, text, short? }] in seconds. The active segment
// (the one under `time`) is highlighted in the rows. `onSeek(seconds)` makes the
// bar and rows clickable. Below md the bar drops its labels and rows go compact.
export default function Timeline({ segments, duration, time = 0, onSeek, ticks = 5, showRows = true, label = "Structure", className }: TimelineProps) {
  const total = duration || segments[segments.length - 1]?.end || 1;
  const active = activeSegmentIndex(segments, time);
  const pct = Math.min(100, Math.max(0, (time / total) * 100));
  const tickValues = Array.from({ length: ticks }, (_, i) => Math.round((total * i) / (ticks - 1)));

  function seekFromBar(e: MouseEvent<HTMLElement>, seg: TimelineSegment) {
    if (!onSeek) return;
    // Keyboard activation (detail 0) jumps to the segment start; a click seeks to the pointer.
    if (e.detail === 0) return onSeek(seg.start);
    const bar = e.currentTarget.parentElement!.getBoundingClientRect();
    onSeek(Math.min(total, Math.max(0, ((e.clientX - bar.left) / bar.width) * total)));
  }

  return (
    <div className={cx("flex flex-col gap-3 md:gap-3.5", className)}>
      <div className="relative flex h-6 gap-[3px] md:h-7" role="group" aria-label={`${label} by seconds`}>
        {segments.map((seg, i) => {
          const tone = TONES[i % TONES.length];
          const El = onSeek ? "button" : "div";
          return (
            <El
              key={`${seg.label}-${seg.start}`}
              type={onSeek ? "button" : undefined}
              onClick={onSeek ? (e: MouseEvent<HTMLElement>) => seekFromBar(e, seg) : undefined}
              aria-label={onSeek ? `${seg.label}, ${formatTime(seg.start)} to ${formatTime(seg.end)}` : undefined}
              className={cx(
                "flex min-w-0 items-center overflow-hidden whitespace-nowrap border-0 p-0 text-left text-[11px] font-semibold focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2",
                onSeek && "cursor-pointer"
              )}
              style={{ flex: seg.end - seg.start, background: tone.bg, color: tone.fg, borderRadius: segmentRadius(i, segments.length) }}
            >
              <span className="hidden truncate pl-2 pr-1 md:block">{seg.label}</span>
            </El>
          );
        })}
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-1 -top-1 w-0.5 -translate-x-1/2 rounded-sm bg-fc-ink" style={{ left: `${pct}%` }} />
      </div>

      <div aria-hidden="true" className="hidden justify-between text-[11px] tabular-nums text-fc-muted md:flex">
        {tickValues.map((t, i) => (
          <span key={i}>{formatTime(t)}</span>
        ))}
      </div>

      {showRows && (
        <ol className="m-0 flex list-none flex-col overflow-hidden rounded-xl border border-fc-line p-0 md:rounded-[14px]">
          {segments.map((seg, i) => {
            const on = i === active;
            const tone = TONES[i % TONES.length];
            const range = `${formatTime(seg.start)} – ${formatTime(seg.end)}`;
            const inner = (
              <>
                {/* Phone layout: swatch, label + time, short text. */}
                <span aria-hidden="true" className="mt-[5px] h-2.5 w-2.5 shrink-0 rounded-[3px] md:hidden" style={{ background: tone.bg, border: tone.line ? `1px solid ${tone.line}` : undefined }} />
                <span className="flex min-w-0 flex-col gap-0.5 md:hidden">
                  <span className="text-sm font-semibold">
                    {seg.label} <span className="text-xs font-normal tabular-nums text-fc-accent-ink">{range.replace(/ /g, "")}</span>
                  </span>
                  <span className="text-[13px] text-fc-ink-3">{seg.short || seg.text}</span>
                </span>
                {/* Desktop layout: time column + text. */}
                <span className="hidden pt-px text-xs font-medium tabular-nums text-fc-accent-ink md:block">{range}</span>
                <span className="hidden text-sm leading-5 md:block">
                  <b className="font-semibold">{seg.label}.</b> <span className="text-fc-ink-3">{seg.text}</span>
                </span>
              </>
            );
            const rowCls = cx(
              "flex w-full gap-3 px-3.5 py-3 text-left md:grid md:grid-cols-[96px_minmax(0,1fr)] md:gap-4 md:px-4",
              on && "bg-fc-accent-soft"
            );
            return (
              <li key={`${seg.label}-${seg.start}`} aria-current={on ? "true" : undefined} className="border-b border-fc-line-soft last:border-b-0">
                {onSeek ? (
                  <button
                    type="button"
                    onClick={() => onSeek(seg.start)}
                    className={cx(rowCls, "border-0 text-fc-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fc-accent", !on && "hover:bg-fc-panel")}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className={rowCls}>{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
