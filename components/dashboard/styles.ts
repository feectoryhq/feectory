// Class helpers with no React in them, so server components can call them too.
// (ui.tsx is a client module: a server component that imports a function or a
// string from it gets a client reference, not the value.) ui.tsx re-exports these.

import { extendTailwindMerge } from "tailwind-merge";

// Later classes win over earlier conflicting ones, so a `className` passed to a
// primitive reliably overrides its defaults (e.g. padding, gap, colours).
// The custom theme values mirror the --shadow-* and --font-* tokens in app/globals.css.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      shadow: ["fc-hover", "fc-pop", "fc-modal", "fc-focus"],
      font: ["accent"],
    },
  },
});

export function cx(...parts: Array<string | false | null | undefined | 0>): string {
  return twMerge(parts.filter(Boolean).join(" "));
}

/* ---------- Buttons ---------- */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "selected";
export type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-fc-accent bg-fc-accent text-white hover:border-fc-accent-hover hover:bg-fc-accent-hover disabled:border-[#DCDCF5] disabled:bg-[#DCDCF5]",
  secondary:
    "border-fc-field bg-white text-fc-ink hover:border-[#D4D4DC] hover:bg-fc-panel hover:shadow-[0_4px_12px_rgba(23,23,40,0.06)] disabled:border-fc-line disabled:bg-white disabled:text-fc-faint disabled:shadow-none",
  ghost: "border-transparent bg-transparent text-fc-ink-2 hover:bg-fc-chip hover:text-fc-ink disabled:bg-transparent disabled:text-fc-faint",
  danger: "border-fc-danger bg-fc-danger text-white hover:brightness-95",
  selected: "border-fc-accent-line bg-fc-accent-tint text-fc-accent-ink",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-[13px]",
  md: "h-10 gap-2 rounded-[10px] px-4 text-sm",
  lg: "h-12 gap-2 rounded-xl px-5 text-[15px]",
};

export interface ButtonStyle {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonClass({ variant = "secondary", size = "md", className }: ButtonStyle = {}): string {
  return cx(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap border font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  );
}

/* ---------- Inputs ---------- */

export const inputClass =
  "h-10 w-full rounded-[10px] border border-fc-field bg-white px-3 text-sm text-fc-ink placeholder:text-fc-label focus:border-fc-accent focus:shadow-fc-focus focus:outline-hidden aria-[invalid=true]:border-fc-danger-line";
