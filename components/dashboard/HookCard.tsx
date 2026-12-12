"use client";

import Link from "next/link";
import type { Hook } from "@/types/dashboard";
import { Tag, cx } from "./ui";
import { SparkleIcon } from "./icons";

interface HookCardProps {
  hook: Hook;
  href?: string;
  selected?: boolean;
  onSelect?: () => void;
  actionLabel?: string;
}

// 9:16 AI UGC hook card.
export default function HookCard({ hook, href, selected, onSelect, actionLabel }: HookCardProps) {
  const label = actionLabel || (selected ? "Selected" : "Use this hook");
  const ariaLabel = `${label}: ${hook.character}, “${hook.line}”`;
  const btn = cx(
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border text-[13px] font-medium no-underline transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
    selected ? "border-fc-accent bg-fc-accent text-white" : "border-fc-field bg-white text-fc-ink hover:bg-fc-panel"
  );
  return (
    <article
      className={cx(
        "flex w-full flex-col overflow-hidden rounded-[14px] border bg-white transition-shadow",
        selected ? "border-fc-accent shadow-fc-focus" : "border-fc-line hover:shadow-fc-hover"
      )}
    >
      <div className="relative overflow-hidden" style={{ aspectRatio: "9 / 16", background: hook.bg }}>
        <span className="absolute left-2.5 top-2.5 inline-flex h-[22px] items-center gap-1 rounded-full bg-white/[0.92] px-2 text-[11px] font-semibold text-fc-ink">
          <SparkleIcon size={12} className="text-fc-accent" />
          AI UGC
        </span>
        <span className="absolute right-2.5 top-2.5 rounded-md bg-black/55 px-[7px] py-[3px] text-[11px] font-semibold tabular-nums text-white">{hook.duration}</span>
        <span aria-hidden="true" className="absolute left-1/2 top-[40%] -ml-8 -mt-8 flex h-16 w-16 items-center justify-center rounded-full border border-white/35 bg-white/[0.14] text-[22px] font-semibold text-white">
          {hook.initial}
        </span>
        <span className="absolute bottom-[18px] left-3.5 right-3.5 text-center text-[15px] font-semibold leading-5 text-white">“{hook.line}”</span>
      </div>
      <div className="flex flex-col gap-2.5 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">{hook.character}</span>
          <span className="text-xs text-fc-muted">{hook.voice}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {hook.tags?.map((t) => (
            <Tag key={t} className="h-[22px]">
              {t}
            </Tag>
          ))}
        </div>
        {onSelect ? (
          <button type="button" onClick={onSelect} aria-pressed={!!selected} aria-label={ariaLabel} className={btn}>
            {label}
          </button>
        ) : (
          <Link href={href || "#"} aria-label={ariaLabel} className={btn}>
            {label}
          </Link>
        )}
      </div>
    </article>
  );
}
