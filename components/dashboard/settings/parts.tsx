"use client";

import type { FormHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import toast from "react-hot-toast";
import type { UsageStat } from "@/libs/dashboard/settings-data";
import { cx } from "../ui";

// Small building blocks shared by the settings screens.

type SettingsCardProps = HTMLAttributes<HTMLElement> &
  Pick<FormHTMLAttributes<HTMLFormElement>, "noValidate"> & {
    as?: "section" | "ul" | "form";
  };

export function SettingsCard({ as: As = "section", className, children, ...rest }: SettingsCardProps) {
  return (
    <As className={cx("rounded-2xl border border-fc-line bg-white", className)} {...rest}>
      {children}
    </As>
  );
}

interface SectionHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  id?: string;
  size?: "lg" | "sm";
  className?: string;
}

export function SectionHeader({ title, description, id, size = "lg", className }: SectionHeaderProps) {
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <h2 id={id} className={cx("m-0 font-semibold", size === "lg" ? "text-[17px]" : "text-[15px]")}>
        {title}
      </h2>
      {description && <p className="m-0 text-sm leading-[21px] text-fc-muted">{description}</p>}
    </div>
  );
}

type StateTone = "success" | "neutral" | "accent";

const STATE_TONES: Record<StateTone, { bg: string; fg: string; dot: string | null }> = {
  success: { bg: "bg-[#E6F6EC]", fg: "text-[#1D6B3C]", dot: "bg-[#2E9E5B]" },
  neutral: { bg: "bg-fc-line-soft", fg: "text-fc-ink-2", dot: "bg-[#8A8A96]" },
  accent: { bg: "bg-fc-accent-tint", fg: "text-fc-accent-ink", dot: null },
};

// Rounded status pill (Active, Connected, Paid, Current…).
interface StatePillProps {
  tone?: StateTone;
  dot?: boolean;
  small?: boolean;
  children?: ReactNode;
}

export function StatePill({ tone = "success", dot = true, small, children }: StatePillProps) {
  const t = STATE_TONES[tone];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-semibold",
        small ? "h-[22px] px-2" : "h-6 px-2.5",
        tone === "accent" ? "text-[11px]" : "text-xs",
        t.bg,
        t.fg
      )}
    >
      {dot && t.dot && <span aria-hidden="true" className={cx("h-1.5 w-1.5 rounded-full", t.dot)} />}
      {children}
    </span>
  );
}

export function UsageBar({ label, value, pct }: UsageStat) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="font-medium text-fc-ink-2">{label}</span>
        <span className="tabular-nums text-fc-muted">{value}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-valuetext={value} className="h-1.5 overflow-hidden rounded-full bg-fc-skel-2">
        <div className="h-1.5 rounded-full bg-fc-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// Square tile with a two-letter monogram (content sources, tools, assistants).
interface MonoTileProps {
  children?: ReactNode;
  size?: number;
  bg?: string;
  fg?: string;
}

export function MonoTile({ children, size = 36, bg = "#F4F4F6", fg = "#3A3A44" }: MonoTileProps) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center font-bold"
      style={{ width: size, height: size, borderRadius: size >= 44 ? 12 : 10, background: bg, color: fg, fontSize: size >= 44 ? 15 : 13 }}
    >
      {children}
    </span>
  );
}

// Placeholder for actions that have no backend yet.
export function comingSoon(message: string): void {
  toast(message, { id: message });
}

export const CodeIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
  </svg>
);

export const CardOutlineIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="3" y="6" width="18" height="13" rx="2.5" />
    <path d="M3 10.5h18" />
  </svg>
);
