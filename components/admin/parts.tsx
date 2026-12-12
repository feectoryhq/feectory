// Small shared pieces for the /admin pages.

import type { ReactNode } from "react";
import { cx } from "@/components/dashboard/styles";
import type { LicensingStatus, Status } from "@/libs/admin/types";

const STATUS_STYLES: Record<Status, string> = {
  draft: "bg-fc-line-soft text-fc-ink-2",
  published: "bg-[#E6F6EC] text-[#1D6B3C]",
  removed: "bg-[#FBEAEA] text-fc-danger",
};

const STATUS_DOTS: Record<Status, string> = {
  draft: "bg-[#8A8A96]",
  published: "bg-[#2E9E5B]",
  removed: "bg-fc-danger",
};

export const STATUS_LABELS: Record<Status, string> = { draft: "Draft", published: "Published", removed: "Removed" };

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <span className={cx("inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold", STATUS_STYLES[status], className)}>
      <span aria-hidden="true" className={cx("h-1.5 w-1.5 rounded-full", STATUS_DOTS[status])} />
      {STATUS_LABELS[status]}
    </span>
  );
}

export const LICENSING_LABELS: Record<LicensingStatus, string> = {
  unreviewed: "Unreviewed",
  attribution_only: "Attribution only",
  licensed: "Licensed",
  takedown_requested: "Takedown requested",
  removed: "Removed",
};

const DATE_TIME = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** "5 Dec 2026, 14:03 UTC" */
export function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : `${DATE_TIME.format(date)} UTC`;
}

export function AdminPage({ title, description, actions, children }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 pb-20 pt-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-2xl font-semibold tracking-[-0.02em] md:text-[28px]">{title}</h1>
          {description && <p className="m-0 max-w-[640px] text-sm text-fc-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Notice({ tone = "error", children }: { tone?: "error" | "success" | "info"; children?: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "rounded-xl border px-4 py-3 text-sm",
        tone === "error" && "border-[#F1C9C9] bg-[#FDF3F3] text-fc-danger",
        tone === "success" && "border-[#C8E9D4] bg-[#F1FAF4] text-[#1D6B3C]",
        tone === "info" && "border-fc-accent-line bg-fc-accent-soft text-fc-accent-ink"
      )}
    >
      {children}
    </div>
  );
}

export const selectClass =
  "h-10 w-full rounded-[10px] border border-fc-field bg-white px-3 text-sm text-fc-ink focus:border-fc-accent focus:shadow-fc-focus focus:outline-hidden";
