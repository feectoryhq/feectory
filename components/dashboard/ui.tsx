"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type RefObject,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { extendTailwindMerge } from "tailwind-merge";
import { STATUS_STYLES } from "@/libs/dashboard/sample-data";
import type { ProjectStatus } from "@/types/dashboard";
import { ChevronDownIcon, CloseIcon, SearchIcon } from "./icons";

// Later classes win over earlier conflicting ones, so a `className` passed to a
// primitive reliably overrides its defaults (e.g. padding, gap, colours).
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      shadow: [{ shadow: ["fc-hover", "fc-pop", "fc-modal", "fc-focus"] }],
      "font-family": [{ font: ["accent"] }],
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

interface ButtonStyle {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonClass({ variant = "secondary", size = "md", className }: ButtonStyle = {}): string {
  return cx(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  );
}

type LinkButtonProps = ButtonStyle & Omit<ComponentProps<typeof Link>, "className" | "href"> & { href: string };
type PlainButtonProps = ButtonStyle & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
export type ButtonProps = LinkButtonProps | PlainButtonProps;

// Renders a Link when given `href`, otherwise a <button>.
export function Button(props: ButtonProps) {
  if (props.href) {
    const { variant, size, className, href, children, ...rest } = props;
    return (
      <Link href={href} className={buttonClass({ variant, size, className })} {...rest}>
        {children}
      </Link>
    );
  }
  // No (or an empty) href: render a plain button, as before.
  const { variant, size, className, href: _href, children, ...rest } = props as PlainButtonProps;
  const cls = buttonClass({ variant, size, className });
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: number;
  variant?: "secondary" | "ghost" | "primary";
  "data-close"?: boolean;
}

export function IconButton({ label, className, size = 40, variant = "secondary", children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-[10px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent",
        variant === "secondary" && "border-fc-field bg-white text-fc-ink-2 hover:bg-fc-panel",
        variant === "ghost" && "border-transparent bg-transparent text-fc-muted hover:bg-fc-chip hover:text-fc-ink",
        variant === "primary" && "border-fc-accent bg-fc-accent text-white hover:bg-fc-accent-hover",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ---------- Pills, tabs and tags ---------- */

// Rounded filter/selection pill. `selected` uses the accent tint.
interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

export function Pill({ selected, className, children, ...rest }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent",
        selected ? "border-fc-accent-line bg-fc-accent-tint text-fc-accent-ink" : "border-fc-field bg-white text-fc-ink-2 hover:bg-fc-panel",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

// Row of pills where exactly one is selected (e.g. app categories, statuses).
export interface TabOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number | null;
}

interface TabsProps<T extends string> {
  options: ReadonlyArray<T | TabOption<T>>;
  value: T | null;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

export function PillTabs<T extends string>({ options, value, onChange, label, className }: TabsProps<T>) {
  return (
    <div role="group" aria-label={label} className={cx("flex flex-wrap gap-2", className)}>
      {options.map((opt) => {
        const id = typeof opt === "string" ? opt : opt.value;
        const text = typeof opt === "string" ? opt : opt.label;
        return (
          <Pill key={id} selected={value === id} onClick={() => onChange(id)}>
            {text}
            {typeof opt === "object" && opt.count != null && (
              <span className={cx("tabular-nums", value === id ? "text-fc-accent-ink/70" : "text-fc-muted")}>{opt.count}</span>
            )}
          </Pill>
        );
      })}
    </div>
  );
}

// Segmented control on a grey track (All / Private / Shared).
export function SegmentedTabs<T extends string>({ options, value, onChange, label, className }: TabsProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={cx("inline-flex gap-1 self-start rounded-full bg-fc-chip p-1", className)}>
      {options.map((opt) => {
        const id = typeof opt === "string" ? opt : opt.value;
        const text = typeof opt === "string" ? opt : opt.label;
        const on = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={cx(
              "h-8 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent",
              on ? "border-fc-field bg-white text-fc-ink" : "border-transparent bg-transparent text-[#5F5F6B] hover:text-fc-ink"
            )}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

interface TagProps {
  tone?: "neutral" | "accent";
  className?: string;
  children?: ReactNode;
}

export function Tag({ tone = "neutral", className, children }: TagProps) {
  return (
    <span
      className={cx(
        "inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-md px-2 text-xs",
        tone === "accent" ? "bg-fc-accent-tint font-semibold text-fc-accent-ink" : "bg-fc-chip font-medium text-fc-ink-3",
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({ status, className }: { status: ProjectStatus; className?: string }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.Idea;
  return (
    <span
      className={cx("inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold", className)}
      style={{ background: s.bg, color: s.fg }}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: s.dot }} />
      {status}
    </span>
  );
}

// Coloured square with the app's initial.
interface AppBadgeProps {
  initial: ReactNode;
  color: string;
  size?: number;
  className?: string;
}

export function AppBadge({ initial, color, size = 22, className }: AppBadgeProps) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-flex shrink-0 items-center justify-center font-bold text-white", className)}
      style={{ width: size, height: size, background: color, borderRadius: size >= 40 ? 12 : 6, fontSize: Math.round(size / 2) }}
    >
      {initial}
    </span>
  );
}

export function Avatar({ initial, size = 32, className }: { initial: ReactNode; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full bg-fc-accent-tint font-semibold text-fc-accent-ink", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initial}
    </span>
  );
}

/* ---------- Inputs ---------- */

export const inputClass =
  "h-10 w-full rounded-[10px] border border-fc-field bg-white px-3 text-sm text-fc-ink placeholder:text-fc-label focus:border-fc-accent focus:shadow-fc-focus focus:outline-none aria-[invalid=true]:border-fc-danger-line";

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  inputClassName?: string;
}

export function SearchInput({ label, className, inputClassName, ...rest }: SearchInputProps) {
  return (
    <label
      className={cx(
        "flex h-10 items-center gap-2 rounded-[10px] border border-fc-field bg-white px-3 text-fc-label focus-within:border-fc-accent focus-within:shadow-fc-focus",
        className
      )}
    >
      <SearchIcon size={16} />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        className={cx("min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-fc-ink outline-none placeholder:text-fc-label focus:ring-0", inputClassName)}
        {...rest}
      />
    </label>
  );
}

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function Field({ label, hint, error, children, className }: FieldProps) {
  return (
    <label className={cx("flex flex-col gap-1.5 text-[13px] font-medium text-fc-ink-2", className)}>
      {label}
      {children}
      {error ? (
        <span className="text-xs font-normal text-fc-danger">{error}</span>
      ) : hint ? (
        <span className="text-xs font-normal text-fc-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(
        "w-full resize-y rounded-xl border border-fc-field bg-white p-3 text-sm leading-[21px] text-fc-ink placeholder:text-fc-label focus:border-fc-accent focus:shadow-fc-focus focus:outline-none",
        className
      )}
      {...rest}
    />
  );
}

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  className?: string;
}

export function Switch({ checked, onChange, label, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2",
        checked ? "bg-fc-accent" : "bg-[#D4D4DC]",
        className
      )}
    >
      <span className={cx("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}

export function Checkbox({ className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return <input type="checkbox" className={cx("h-4 w-4 cursor-pointer rounded accent-fc-accent", className)} {...rest} />;
}

/* ---------- Dropdown (filter menus) ---------- */

// A pill that opens a list of options. `value` null means "any".
interface FilterMenuProps<T extends string> {
  label: string;
  value: T | null;
  options: ReadonlyArray<TabOption<T>>;
  onChange: (value: T | null) => void;
  anyLabel?: string;
}

export function FilterMenu<T extends string>({ label, value, options, onChange, anyLabel = "Any" }: FilterMenuProps<T>) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");
  useOutsideClose(ref, close);
  const active = value != null;
  return (
    <details ref={ref} className="relative">
      <summary
        className={cx(
          "inline-flex h-[34px] cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-full border pl-3 pr-2.5 text-[13px] font-medium transition-colors [&::-webkit-details-marker]:hidden",
          active ? "border-fc-accent-line bg-fc-accent-tint text-fc-accent-ink" : "border-fc-field bg-white text-fc-ink-2 hover:bg-fc-panel"
        )}
      >
        {active ? `${label}: ${options.find((o) => o.value === value)?.label ?? value}` : label}
        <ChevronDownIcon size={14} />
      </summary>
      <div role="menu" className="absolute left-0 top-full z-30 mt-2 min-w-[200px] rounded-[14px] border border-fc-field bg-white p-1.5 shadow-fc-pop">
        {[{ value: null, label: anyLabel } as { value: T | null; label: ReactNode; count?: number | null }, ...options].map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            role="menuitemradio"
            aria-checked={value === opt.value}
            onClick={() => {
              onChange(opt.value);
              close();
            }}
            className={cx(
              "flex h-9 w-full items-center justify-between gap-3 rounded-lg px-2.5 text-left text-sm",
              value === opt.value ? "bg-fc-accent-soft font-medium text-fc-accent-ink" : "text-fc-ink hover:bg-fc-chip"
            )}
          >
            {opt.label}
            {opt.count != null && <span className="text-xs tabular-nums text-fc-muted">{opt.count}</span>}
          </button>
        ))}
      </div>
    </details>
  );
}

export function useOutsideClose(ref: RefObject<HTMLElement | null>, onClose: () => void, active = true): void {
  useEffect(() => {
    if (!active) return undefined;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, onClose, active]);
}

/* ---------- Modal ---------- */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** "sm" is 400px wide, "md" 560px. */
  size?: "sm" | "md";
}

export function Modal({ open, onClose, title, description, children, footer, size = "sm" }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Keep the latest onClose in a ref so an inline arrow from the parent
  // doesn't re-run the focus effect on every render.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    const first = panelRef.current?.querySelector<HTMLElement>("input, textarea, select, button:not([data-close])");
    (first || panelRef.current)?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(23,23,28,0.48)] p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          "flex max-h-[90vh] w-full flex-col gap-2.5 overflow-y-auto rounded-2xl bg-white p-[22px] text-fc-ink shadow-fc-modal outline-none",
          size === "sm" ? "max-w-[400px]" : "max-w-[560px]"
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="m-0 text-base font-semibold">
            {title}
          </h2>
          <IconButton label="Close" variant="ghost" size={32} data-close onClick={onClose} className="-mr-2 -mt-1.5">
            <CloseIcon size={16} />
          </IconButton>
        </div>
        {description && <p className="m-0 text-sm leading-[21px] text-[#5F5F6B]">{description}</p>}
        {children}
        {footer && <div className="mt-2 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/* ---------- Page scaffolding ---------- */

// Page title with one Instrument Serif accent word, e.g. <PageTitle accent="library">Content</PageTitle>.
interface PageTitleProps {
  children?: ReactNode;
  accent?: ReactNode;
  after?: ReactNode;
  description?: ReactNode;
  className?: string;
}

export function PageTitle({ children, accent, after, description, className }: PageTitleProps) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <h1 className="m-0 text-[26px] font-semibold leading-8 tracking-[-0.02em] md:text-[32px] md:leading-10">
        {children}
        {accent && (
          <>
            {" "}
            <span className="font-accent text-[32px] font-normal italic tracking-[-0.01em] text-fc-accent md:text-[40px]">{accent}</span>
          </>
        )}
        {after && <> {after}</>}
      </h1>
      {description && <p className="m-0 max-w-[640px] text-[15px] leading-[22px] text-fc-muted">{description}</p>}
    </div>
  );
}

// Content column with the design's max width and padding.
export function PageBody({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex w-full max-w-[1240px] flex-col gap-7 px-4 pb-28 pt-5 md:px-6 md:pb-16 md:pt-9 lg:px-10", className)}>{children}</div>
  );
}

export function SectionLabel({ children, className, as: As = "h2" }: { children?: ReactNode; className?: string; as?: ElementType }) {
  return <As className={cx("m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-fc-label", className)}>{children}</As>;
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx("rounded-[14px] border border-fc-line bg-white", className)} {...rest}>
      {children}
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, children, action, className }: EmptyStateProps) {
  return (
    <section className={cx("flex flex-col items-center gap-3.5 rounded-2xl border border-dashed border-[#DCDCE3] bg-fc-panel px-6 py-16 text-center md:py-20", className)}>
      {icon && (
        <div aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-fc-accent-tint text-fc-accent">
          {icon}
        </div>
      )}
      <h2 className="m-0 mt-1.5 text-lg font-semibold">{title}</h2>
      {children && <div className="m-0 max-w-[440px] text-sm leading-[21px] text-fc-muted">{children}</div>}
      {action && <div className="mt-2 flex w-full max-w-[480px] flex-wrap justify-center gap-2">{action}</div>}
    </section>
  );
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-md bg-fc-skel-2", className)} style={style} />;
}

export const CARD_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(232px,1fr))] sm:gap-6";
