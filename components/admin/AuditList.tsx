import Link from "next/link";
import type { AuditEntry, Status } from "@/libs/admin/types";
import { LICENSING_LABELS, STATUS_LABELS, formatWhen } from "./parts";

function label(value: unknown): string {
  if (typeof value !== "string") return "—";
  return STATUS_LABELS[value as Status] ?? LICENSING_LABELS[value as keyof typeof LICENSING_LABELS] ?? value;
}

/** "Published (was Draft)", "Created as Draft", "Edited", with the reason when there is one. */
export function describeChange(change: Record<string, unknown>): string {
  if (change.created) return `Created as ${label(change.status).toLowerCase()}`;
  if (change.edited) return "Edited";
  const parts: string[] = [];
  const status = change.status as [unknown, unknown] | undefined;
  if (Array.isArray(status) && status[0] !== status[1]) parts.push(`${label(status[1])} (was ${label(status[0]).toLowerCase()})`);
  const licensing = change.licensing_status as [unknown, unknown] | undefined;
  if (Array.isArray(licensing) && licensing[0] !== licensing[1]) parts.push(`Licensing: ${label(licensing[1])}`);
  const text = parts.join(" · ") || "Changed";
  return typeof change.reason === "string" && change.reason ? `${text}: ${change.reason}` : text;
}

function targetHref(entry: AuditEntry): string | null {
  if (entry.targetType === "item") return `/admin/items/${entry.targetId}`;
  if (entry.targetType === "app") return `/admin/apps/${entry.targetId}`;
  return null;
}

export default function AuditList({ entries, showTarget = true }: { entries: AuditEntry[]; showTarget?: boolean }) {
  if (entries.length === 0) return <p className="m-0 text-sm text-fc-muted">No changes recorded yet.</p>;
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {entries.map((entry) => {
        const href = targetHref(entry);
        return (
          <li key={entry.id} className="flex flex-col gap-0.5 border-b border-fc-line-soft py-2.5 text-sm last:border-0 md:flex-row md:items-baseline md:gap-4">
            <span className="w-[190px] shrink-0 text-xs text-fc-muted">{formatWhen(entry.at)}</span>
            {showTarget && (
              <span className="w-[220px] shrink-0 truncate font-mono text-xs">
                {entry.targetType}:{" "}
                {href ? (
                  <Link href={href} className="text-fc-accent-ink">
                    {entry.targetId}
                  </Link>
                ) : (
                  entry.targetId
                )}
              </span>
            )}
            <span className="min-w-0 flex-1">{describeChange(entry.change)}</span>
            <span className="shrink-0 text-xs text-fc-muted">{entry.actor ?? "script"}</span>
          </li>
        );
      })}
    </ol>
  );
}
