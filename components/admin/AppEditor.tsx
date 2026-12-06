"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppBadge, Button, Field, Textarea, cx, inputClass } from "@/components/dashboard/ui";
import { saveAppAction, setAppStatusAction } from "@/app/admin/actions";
import type { AdminApp, AdminAppInput } from "@/libs/admin/types";
import { Notice } from "./parts";
import StatusActions from "./StatusActions";

interface FormState {
  slug: string;
  name: string;
  initial: string;
  color: string;
  category: string;
  group: string;
  blurb: string;
  sortOrder: number;
  kind: string;
  stores: string;
  patterns: string;
}

function initial(app: AdminApp | null): FormState {
  const notes = app?.notes ?? {};
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    slug: app?.slug ?? "",
    name: app?.name ?? "",
    initial: app?.initial ?? "",
    color: app?.color ?? "#3F4E63",
    category: app?.category ?? "",
    group: app?.group ?? "",
    blurb: app?.blurb ?? "",
    sortOrder: app?.sortOrder ?? 0,
    kind: typeof notes.kind === "string" ? notes.kind : "",
    stores: arr(notes.stores).join(", "),
    patterns: arr(notes.patterns).join("\n"),
  };
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function toInput(s: FormState, existingNotes: Record<string, unknown> | null): AdminAppInput {
  const stores = s.stores.split(",").map((x) => x.trim()).filter(Boolean);
  const patterns = s.patterns.split("\n").map((x) => x.trim()).filter(Boolean);
  // Keep note fields this form doesn't edit (like per-platform counts).
  const notes: Record<string, unknown> = { ...(existingNotes ?? {}) };
  for (const [key, value] of Object.entries({ kind: s.kind.trim(), stores, patterns })) {
    if ((Array.isArray(value) && value.length) || (typeof value === "string" && value)) notes[key] = value;
    else delete notes[key];
  }
  return {
    name: s.name,
    initial: s.initial || s.name.charAt(0).toUpperCase(),
    color: s.color,
    category: s.category,
    group: s.group,
    blurb: s.blurb,
    sortOrder: s.sortOrder,
    notes: Object.keys(notes).length ? notes : null,
  };
}

export default function AppEditor({ app, groups }: { app: AdminApp | null; groups: string[] }) {
  const router = useRouter();
  const isNew = !app;
  const [state, setState] = useState<FormState>(() => initial(app));
  const [saved, setSaved] = useState<FormState>(state);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [current, setCurrent] = useState<AdminApp | null>(app);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dirty = useMemo(() => JSON.stringify(state) !== JSON.stringify(saved), [state, saved]);

  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((s) => {
      const next = { ...s, [key]: value };
      if (isNew && !slugTouched && key === "name") next.slug = slugify(String(value));
      return next;
    });
  }

  async function save() {
    setError(null);
    setNotice(null);
    if (!state.slug) return setError("Give the app a slug.");
    setBusy(true);
    const result = await saveAppAction(state.slug, toInput(state, app?.notes ?? null), isNew);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setSaved(state);
    setCurrent(result.data);
    if (isNew) router.replace(`/admin/apps/${result.data.slug}`);
    else {
      setNotice(result.data.status === "published" ? "Saved. The changes are live." : "Saved.");
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="flex flex-col gap-4 rounded-[14px] border border-fc-line bg-white p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Name">
            <input className={inputClass} value={state.name} onChange={(e) => set("name", e.target.value)} placeholder="Lumen" />
          </Field>
          <Field label="Slug" hint={isNew ? "Used in links; can't be changed after saving." : "Can't be changed."}>
            <input
              className={cx(inputClass, "font-mono")}
              value={state.slug}
              readOnly={!isNew}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value.toLowerCase());
              }}
            />
          </Field>
          <Field label="Category" hint="Shown under the name, like Health · Sleep">
            <input className={inputClass} value={state.category} onChange={(e) => set("category", e.target.value)} />
          </Field>
          <Field label="Group" hint="The tab on the Apps page. Type a new one to add it.">
            <input className={inputClass} list="groups" value={state.group} onChange={(e) => set("group", e.target.value)} />
            <datalist id="groups">
              {groups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="Badge">
            <div className="flex items-center gap-2">
              <AppBadge initial={state.initial || state.name.charAt(0).toUpperCase() || "?"} color={state.color} size={40} />
              <input aria-label="Badge letter" className={cx(inputClass, "w-16 text-center")} maxLength={2} value={state.initial} onChange={(e) => set("initial", e.target.value)} placeholder={state.name.charAt(0).toUpperCase()} />
              <input type="color" aria-label="Badge colour" value={state.color} onChange={(e) => set("color", e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded-lg border border-fc-field bg-white p-1" />
              <input aria-label="Badge colour code" className={cx(inputClass, "font-mono")} value={state.color} onChange={(e) => set("color", e.target.value)} />
            </div>
          </Field>
          <Field label="Order" hint="Lower numbers come first.">
            <input type="number" min={0} className={inputClass} value={state.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value) || 0)} />
          </Field>
        </div>
        <Field label="Blurb" hint="One or two sentences on the Apps page.">
          <Textarea rows={2} value={state.blurb} onChange={(e) => set("blurb", e.target.value)} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Kind of app" hint="Like Sleep tracker">
            <input className={inputClass} value={state.kind} onChange={(e) => set("kind", e.target.value)} />
          </Field>
          <Field label="Stores" hint="Comma-separated, like iOS, Android">
            <input className={inputClass} value={state.stores} onChange={(e) => set("stores", e.target.value)} />
          </Field>
        </div>
        <Field label="Patterns we see" hint="One per line. Shown on the app's page.">
          <Textarea rows={3} value={state.patterns} onChange={(e) => set("patterns", e.target.value)} />
        </Field>
      </section>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <div className="flex flex-col gap-3 rounded-[14px] border border-fc-line bg-white p-4">
          {error && <Notice>{error}</Notice>}
          {notice && !dirty && <Notice tone="success">{notice}</Notice>}
          <Button variant="primary" disabled={busy || (!dirty && !isNew)} onClick={() => void save()}>
            {busy ? "Saving…" : isNew ? "Save draft" : dirty ? "Save changes" : "Saved"}
          </Button>
        </div>
        {current && (
          <>
            <div className="rounded-[14px] border border-fc-line bg-white p-4">
              <StatusActions
                status={current.status}
                statusReason={current.statusReason}
                what="the app (its items stay as they are; use Remove to take everything down)"
                disabled={dirty}
                disabledReason={dirty ? "Save your changes first." : undefined}
                onChange={async (change) => {
                  const result = await setAppStatusAction(current.slug, change);
                  if (result.ok) {
                    setCurrent(result.data);
                    router.refresh();
                  }
                  return result.ok ? { ok: true } : result;
                }}
              />
            </div>
            <Link href={`/admin?app=${current.slug}`} className="text-sm font-medium text-fc-accent-ink">
              See its {current.itemCount} item{current.itemCount === 1 ? "" : "s"} →
            </Link>
          </>
        )}
      </aside>
    </div>
  );
}
