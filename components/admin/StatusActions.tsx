"use client";

import { useState } from "react";
import { Button, Textarea } from "@/components/dashboard/ui";
import type { Status, StatusChange } from "@/libs/admin/types";
import { Notice, StatusBadge } from "./parts";

type Result = { ok: true } | { ok: false; error: string };

interface StatusActionsProps {
  status: Status;
  statusReason: string | null;
  /** What "removed" takes away, for the confirmation copy. */
  what: string;
  disabled?: boolean;
  disabledReason?: string;
  /** Shown before publishing, with a "Publish anyway" choice (for example unmet format checks). */
  publishWarning?: string;
  onChange: (change: StatusChange) => Promise<Result>;
}

// Publish, unpublish, remove (with a reason) and restore.
export default function StatusActions({ status, statusReason, what, disabled, disabledReason, publishWarning, onChange }: StatusActionsProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmPublish, setConfirmPublish] = useState(false);

  async function change(next: StatusChange) {
    setBusy(true);
    setError(null);
    const result = await onChange(next);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setRemoving(false);
    setReason("");
    setConfirmPublish(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Status</span>
        <StatusBadge status={status} />
      </div>
      {status === "removed" && statusReason && <p className="m-0 text-xs text-fc-muted">Removed: {statusReason}</p>}
      {disabled && disabledReason && <p className="m-0 text-xs text-fc-muted">{disabledReason}</p>}
      {error && <Notice>{error}</Notice>}

      {confirmPublish && !removing && (
        <div className="flex flex-col gap-2 rounded-xl border border-fc-accent-line bg-fc-accent-soft p-3">
          <p className="m-0 text-[13px] text-fc-ink-2">{publishWarning} Publish anyway, or finish the breakdown first?</p>
          <div className="flex gap-2">
            <Button variant="primary" size="sm" disabled={busy || disabled} onClick={() => change({ status: "published" })}>
              Publish anyway
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmPublish(false)}>
              Not yet
            </Button>
          </div>
        </div>
      )}

      {!removing && !confirmPublish && (
        <div className="flex flex-wrap gap-2">
          {status === "draft" && (
            <Button variant="primary" size="sm" disabled={busy || disabled} onClick={() => (publishWarning ? setConfirmPublish(true) : change({ status: "published" }))}>
              Publish
            </Button>
          )}
          {status === "published" && (
            <Button size="sm" disabled={busy || disabled} onClick={() => change({ status: "draft" })}>
              Unpublish
            </Button>
          )}
          {status === "removed" ? (
            <Button size="sm" disabled={busy || disabled} onClick={() => change({ status: "draft" })}>
              Restore as draft
            </Button>
          ) : (
            <Button size="sm" variant="ghost" className="text-fc-danger" disabled={busy || disabled} onClick={() => setRemoving(true)}>
              Remove…
            </Button>
          )}
        </div>
      )}

      {removing && (
        <form
          className="flex flex-col gap-2 rounded-xl border border-[#F1C9C9] bg-[#FDF6F6] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void change({ status: "removed", reason });
          }}
        >
          <label htmlFor="remove-reason" className="text-[13px] font-medium text-fc-ink-2">
            Why is it being removed? It goes in the audit log and {what} stops being served right away.
          </label>
          <Textarea id="remove-reason" rows={2} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: takedown request from the advertiser" />
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !reason.trim()} className="inline-flex h-8 items-center rounded-lg bg-fc-danger px-3 text-[13px] font-medium text-white disabled:opacity-50">
              Remove
            </button>
            <Button size="sm" variant="ghost" onClick={() => setRemoving(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
