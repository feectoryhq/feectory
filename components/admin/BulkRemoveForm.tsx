"use client";

import { useState } from "react";
import { Field, Textarea, inputClass } from "@/components/dashboard/ui";
import { bulkRemoveAction } from "@/app/admin/actions";
import type { AdminApp } from "@/libs/admin/types";
import { Notice, selectClass } from "./parts";

export default function BulkRemoveForm({ apps, advertisers }: { apps: AdminApp[]; advertisers: string[] }) {
  const [by, setBy] = useState<"advertiser" | "app">("advertiser");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const target = by === "app" ? (apps.find((a) => a.slug === value)?.name ?? value) : value;

  async function submit() {
    setBusy(true);
    setResult(null);
    const res = await bulkRemoveAction({ by, value: value.trim(), reason: reason.trim() });
    setBusy(false);
    setConfirm(false);
    if (!res.ok) return setResult({ tone: "error", text: res.error });
    const { items, apps: removedApps } = res.data;
    setResult({
      tone: "success",
      text: `Removed ${items} item${items === 1 ? "" : "s"}${removedApps ? " and the app" : ""} from ${target}. They stopped being served right away.`,
    });
    setValue("");
    setReason("");
  }

  return (
    <form
      className="flex max-w-[640px] flex-col gap-4 rounded-[14px] border border-fc-line bg-white p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setConfirm(true);
      }}
    >
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <div role="radiogroup" aria-label="Remove by" className="flex flex-wrap gap-x-5 gap-y-2">
        {(
          [
            ["advertiser", "Everything from an advertiser"],
            ["app", "An app and all its items"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <input type="radio" name="by" className="h-4 w-4 accent-fc-accent" checked={by === key} onChange={() => (setBy(key), setValue(""), setConfirm(false))} />
            {label}
          </label>
        ))}
      </div>
      {by === "advertiser" ? (
        <Field label="Advertiser" hint="Matches the advertiser name on items, ignoring case.">
          <input className={inputClass} list="advertisers" required value={value} onChange={(e) => (setValue(e.target.value), setConfirm(false))} />
          <datalist id="advertisers">
            {advertisers.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </Field>
      ) : (
        <Field label="App">
          <select className={selectClass} required value={value} onChange={(e) => (setValue(e.target.value), setConfirm(false))}>
            <option value="">Choose an app</option>
            {apps.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.name} ({a.itemCount} item{a.itemCount === 1 ? "" : "s"})
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Reason" hint="Goes in the audit log for every removed item.">
        <Textarea rows={2} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: takedown request received 5 Dec" />
      </Field>

      {!confirm ? (
        <div>
          <button type="submit" disabled={!value.trim() || !reason.trim()} className="inline-flex h-10 items-center rounded-[10px] bg-fc-danger px-4 text-sm font-medium text-white disabled:opacity-50">
            Remove…
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-[#F1C9C9] bg-[#FDF6F6] p-3">
          <p className="m-0 text-sm">
            Remove everything from <strong>{target}</strong>? Users stop seeing it right away. You can restore items one by one later.
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void submit()} className="inline-flex h-9 items-center rounded-lg bg-fc-danger px-3.5 text-sm font-medium text-white disabled:opacity-50">
              {busy ? "Removing…" : "Yes, remove it all"}
            </button>
            <button type="button" onClick={() => setConfirm(false)} className="h-9 rounded-lg px-3 text-sm text-fc-ink-2 hover:bg-fc-chip">
              Cancel
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
