"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Field, Textarea, cx, inputClass } from "@/components/dashboard/ui";
import { completeUploadAction, prefillItemAction, saveItemAction, setItemStatusAction, startUploadAction } from "@/app/admin/actions";
import { embedUrlFromSource, formatDuration, suggestItemId } from "@/libs/admin/embed";
import {
  STRUCTURE_GUIDE,
  STRUCTURE_LABELS,
  countSentences,
  formatChecks,
  formatSpecs,
  nextSegment,
  parseDuration,
  parseTranscriptPaste,
  suggestSegments,
  type FormatCheck,
} from "@/libs/admin/format";
import { uploadVideo, type UploadPhase } from "@/libs/admin/upload-browser";
import {
  KINDS,
  LICENSING_STATUSES,
  PLATFORMS,
  type AdminApp,
  type AdminItem,
  type AdminItemInput,
  type AdminItemMedia,
  type LicensingStatus,
} from "@/libs/admin/types";
import type { ItemKind, Platform, TimelineSegment, TranscriptLine } from "@/types/dashboard";
import { LICENSING_LABELS, Notice, selectClass } from "./parts";
import StatusActions from "./StatusActions";

const FORMATS = ["UGC", "Talking head", "Screen recording", "Reels", "Short", "Static", "Carousel", "Skit", "Tutorial"];

interface Breakdown {
  hookAccent: string;
  specs: string;
  summary: string;
  points: string;
  note: string;
  segments: TimelineSegment[];
  transcript: TranscriptLine[];
}

interface FormState {
  id: string;
  appSlug: string;
  kind: ItemKind;
  platform: Platform;
  format: string;
  duration: string;
  publishedAt: string;
  hook: string;
  caption: string;
  bg: string;
  sourceUrl: string;
  advertiser: string;
  licensingStatus: LicensingStatus;
  mediaMode: "hosted" | "embed" | "none";
  media: AdminItemMedia | null;
  embedUrl: string;
  breakdown: Breakdown;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function toBreakdown(analysis: Record<string, unknown> | null): Breakdown {
  const why = (analysis?.why ?? {}) as Record<string, unknown>;
  return {
    hookAccent: str(analysis?.hookAccent),
    specs: str(analysis?.specs),
    summary: str(why.summary),
    points: list<string>(why.points).join("\n"),
    note: str(analysis?.note),
    segments: list<TimelineSegment>(analysis?.segments),
    transcript: list<TranscriptLine>(analysis?.transcript),
  };
}

function fromBreakdown(b: Breakdown): Record<string, unknown> | null {
  const points = b.points
    .split("\n")
    .map((p) => p.trim())
    .filter(Boolean);
  // Drop empty rows, and an empty short text (the timeline then shows the full one).
  const segments = b.segments
    .filter((s) => s.label.trim() || s.text.trim())
    .map(({ short, ...s }) => (short?.trim() ? { ...s, short: short.trim() } : s));
  const transcript = b.transcript.filter((t) => t.text.trim());
  const empty = !b.hookAccent && !b.specs && !b.summary && !points.length && !b.note && !segments.length && !transcript.length;
  if (empty) return null;
  return { hookAccent: b.hookAccent.trim(), specs: b.specs.trim(), why: { summary: b.summary.trim(), points }, segments, transcript, note: b.note.trim() };
}

function initialState(item: AdminItem | null, apps: AdminApp[]): FormState {
  const app = apps.find((a) => a.slug === item?.appSlug) ?? apps[0];
  return {
    id: item?.id ?? "",
    appSlug: item?.appSlug ?? app?.slug ?? "",
    kind: item?.kind ?? "Ad",
    platform: item?.platform ?? "TikTok",
    format: item?.format ?? "UGC",
    duration: item?.duration ?? "",
    publishedAt: item?.publishedAt ?? new Date().toISOString().slice(0, 10),
    hook: item?.hook ?? "",
    caption: item?.caption ?? "",
    bg: item?.bg ?? "#2B2B2B",
    sourceUrl: item?.sourceUrl ?? "",
    advertiser: item?.advertiser ?? app?.name ?? "",
    licensingStatus: item?.licensingStatus ?? "unreviewed",
    mediaMode: item?.media.mode ?? "hosted",
    media: item?.media.mode === "hosted" ? item.media : null,
    embedUrl: item?.media.mode === "embed" ? item.media.embedUrl : "",
    breakdown: toBreakdown(item?.analysis ?? null),
  };
}

function toInput(s: FormState): AdminItemInput | string {
  let media: AdminItemInput["media"];
  if (s.mediaMode === "hosted") {
    if (!s.media || s.media.mode !== "hosted") return "Upload the video, or choose Embed or No media.";
    media = { mode: "hosted", sha256: s.media.sha256 };
  } else if (s.mediaMode === "embed") {
    if (!s.embedUrl.trim()) return "Paste the embed link, or use the source link.";
    media = { mode: "embed", embedUrl: s.embedUrl.trim() };
  } else {
    media = { mode: "none" };
  }
  return {
    appSlug: s.appSlug,
    kind: s.kind,
    platform: s.platform,
    format: s.format,
    duration: s.duration,
    publishedAt: s.publishedAt,
    hook: s.hook,
    caption: s.caption,
    bg: s.bg,
    sourceUrl: s.sourceUrl,
    advertiser: s.advertiser,
    media,
    analysis: fromBreakdown(s.breakdown),
    licensingStatus: s.licensingStatus,
  };
}

function Section({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-[14px] border border-fc-line bg-white p-5">
      <div>
        <h2 className="m-0 text-[15px] font-semibold">{title}</h2>
        {description && <p className="m-0 mt-0.5 text-[13px] text-fc-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

const PHASE_LABEL: Record<UploadPhase, string> = { reading: "Reading the video…", uploading: "Uploading", saving: "Saving…" };

interface ItemEditorProps {
  item: AdminItem | null;
  apps: AdminApp[];
  /** Signed preview links for an existing hosted video. */
  preview: { video: string | null; poster: string | null; thumb: string | null };
  history?: ReactNode;
}

export default function ItemEditor({ item, apps, preview, history }: ItemEditorProps) {
  const router = useRouter();
  const isNew = !item;
  const [state, setState] = useState<FormState>(() => initialState(item, apps));
  const [saved, setSaved] = useState<FormState>(state);
  const [idTouched, setIdTouched] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [prefilling, setPrefilling] = useState(false);
  const [prefillInfo, setPrefillInfo] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ phase: UploadPhase; progress?: number } | null>(null);
  const [localVideo, setLocalVideo] = useState<string | null>(null);
  const [current, setCurrent] = useState<AdminItem | null>(item);

  const dirty = useMemo(() => JSON.stringify(state) !== JSON.stringify(saved), [state, saved]);
  const app = apps.find((a) => a.slug === state.appSlug);
  const durationSeconds = parseDuration(state.duration) ?? (state.media?.mode === "hosted" && state.media.durationSeconds ? Math.round(state.media.durationSeconds) : null);
  const summarySentences = useMemo(() => countSentences(state.breakdown.summary), [state.breakdown.summary]);
  const pointCount = useMemo(() => state.breakdown.points.split("\n").map((p) => p.trim()).filter(Boolean).length, [state.breakdown.points]);
  const checks = useMemo(
    () =>
      formatChecks({
        hook: state.hook,
        hookAccent: state.breakdown.hookAccent,
        summary: state.breakdown.summary,
        points: state.breakdown.points.split("\n"),
        segments: state.breakdown.segments,
        specs: state.breakdown.specs,
        note: state.breakdown.note,
        licensingStatus: state.licensingStatus,
        durationSeconds,
        sourceUrl: state.sourceUrl,
        advertiser: state.advertiser,
        appPublished: app ? app.status === "published" : undefined,
      }),
    [state, durationSeconds, app]
  );
  const unmet = checks.filter((c) => !c.ok);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  useEffect(() => () => void (localVideo && URL.revokeObjectURL(localVideo)), [localVideo]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((s) => {
      const next = { ...s, [key]: value };
      if (isNew && !idTouched && (key === "hook" || key === "appSlug")) next.id = suggestItemId(next.appSlug, next.hook);
      return next;
    });
  }

  function setBreakdown<K extends keyof Breakdown>(key: K, value: Breakdown[K]) {
    setState((s) => ({ ...s, breakdown: { ...s.breakdown, [key]: value } }));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const { media, details } = await uploadVideo(
        file,
        { start: startUploadAction, complete: completeUploadAction },
        (phase, progress) => setUpload({ phase, progress }),
      );
      setLocalVideo(URL.createObjectURL(file));
      setState((s) => {
        const nextDuration = s.duration || formatDuration(details.durationSeconds);
        return {
          ...s,
          media,
          mediaMode: "hosted",
          duration: nextDuration,
          breakdown: { ...s.breakdown, specs: s.breakdown.specs || formatSpecs(details.width, details.height, nextDuration) },
        };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed.");
    } finally {
      setUpload(null);
    }
  }

  async function onPrefill(refresh = false) {
    const raw = state.sourceUrl.trim();
    if (!raw) return setError("Paste the link to the original post first.");
    setError(null);
    setPrefillInfo(null);
    setPrefilling(true);
    const result = await prefillItemAction(raw, refresh);
    setPrefilling(false);
    if (!result.ok) return setError(result.error);
    const d = result.data;
    setState((s) => {
      const nextHook = s.hook.trim() ? s.hook : (d.hookSuggestion ?? s.hook);
      const nextDuration = s.duration.trim() && !refresh ? s.duration : (d.duration ?? s.duration);
      const defaultAppName = apps.find((a) => a.slug === s.appSlug)?.name ?? "";
      const canReplaceAdvertiser = !s.advertiser.trim() || (isNew && s.advertiser === defaultAppName);
      const next: FormState = {
        ...s,
        sourceUrl: d.canonicalUrl || s.sourceUrl,
        platform: d.platform,
        kind: d.kind ?? s.kind,
        format: d.format ?? s.format,
        advertiser: d.advertiser && (canReplaceAdvertiser || refresh) ? d.advertiser : s.advertiser,
        publishedAt: d.publishedAt && (isNew || refresh || !s.publishedAt) ? d.publishedAt : s.publishedAt,
        duration: nextDuration,
        caption: d.caption && (!s.caption.trim() || refresh) ? d.caption : s.caption,
        hook: nextHook,
        embedUrl: d.embedUrl && (!s.embedUrl.trim() || refresh) ? d.embedUrl : s.embedUrl,
        breakdown: {
          ...s.breakdown,
          specs: d.specs && (!s.breakdown.specs.trim() || refresh) ? d.specs : s.breakdown.specs,
          transcript: d.transcript.length && (s.breakdown.transcript.length === 0 || refresh) ? d.transcript : s.breakdown.transcript,
        },
      };
      if (isNew && !idTouched && nextHook) next.id = suggestItemId(next.appSlug, nextHook);
      return next;
    });
    const parts = [
      d.cached ? "Prefilled (cached)" : "Prefilled",
      d.transcript.length ? `${d.transcript.length} transcript line${d.transcript.length === 1 ? "" : "s"}` : "no transcript found",
    ];
    setPrefillInfo(`${parts.join(" · ")}. Review the fields and write the breakdown.`);
  }

  async function save() {
    setError(null);
    setNotice(null);
    const id = state.id.trim();
    if (!id) return setError("Give the item an ID.");
    const input = toInput(state);
    if (typeof input === "string") return setError(input);
    setBusy(true);
    const result = await saveItemAction(id, input, isNew);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setSaved(state);
    setCurrent(result.data);
    if (isNew) {
      router.replace(`/admin/items/${result.data.id}`);
    } else {
      setNotice(result.data.status === "published" ? "Saved. The changes are live." : "Saved.");
      router.refresh();
    }
  }

  const videoSrc = localVideo ?? (state.media?.mode === "hosted" && state.media.sha256 === (item?.media.mode === "hosted" ? item.media.sha256 : null) ? preview.video : null);
  const posterSrc = localVideo ? undefined : (preview.poster ?? preview.thumb ?? undefined);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-5">
        {apps.length === 0 && <Notice tone="info">Add an app first (Apps tab), then come back to add its items.</Notice>}

        <Section title="Basics">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="App">
              <select className={selectClass} value={state.appSlug} onChange={(e) => set("appSlug", e.target.value)}>
                {apps.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name}
                    {a.status !== "published" ? ` (${a.status})` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="ID" hint={isNew ? "Used in links; can't be changed after saving." : "Can't be changed."}>
              <input
                className={cx(inputClass, "font-mono")}
                value={state.id}
                readOnly={!isNew}
                onChange={(e) => {
                  setIdTouched(true);
                  set("id", e.target.value.toLowerCase());
                }}
                placeholder="app-short-description"
              />
            </Field>
            <Field label="Type">
              <select className={selectClass} value={state.kind} onChange={(e) => set("kind", e.target.value as ItemKind)}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k === "Ad" ? "Ad" : "Organic post"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Platform">
              <select className={selectClass} value={state.platform} onChange={(e) => set("platform", e.target.value as Platform)}>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Format">
              <input className={inputClass} list="formats" value={state.format} onChange={(e) => set("format", e.target.value)} />
              <datalist id="formats">
                {FORMATS.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Published on">
                <input type="date" className={inputClass} value={state.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} />
              </Field>
              <Field label="Length" hint="Like 0:24">
                <input className={inputClass} value={state.duration} onChange={(e) => set("duration", e.target.value)} placeholder="0:24" />
              </Field>
            </div>
          </div>
        </Section>

        <Section title="Source and attribution" description="Always kept, whatever happens to the media.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Link to the original post" hint="TikTok, Instagram, Meta Ad Library or YouTube links can be prefilled." className="md:col-span-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  className={cx(inputClass, "flex-1")}
                  type="url"
                  value={state.sourceUrl}
                  onChange={(e) => set("sourceUrl", e.target.value)}
                  placeholder="https://www.tiktok.com/@app/video/…"
                />
                <Button size="sm" disabled={prefilling || !state.sourceUrl.trim()} onClick={() => void onPrefill(false)}>
                  {prefilling ? "Prefilling…" : "Prefill from link"}
                </Button>
              </div>
              {prefillInfo && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-fc-muted">
                  <span>{prefillInfo}</span>
                  <button
                    type="button"
                    disabled={prefilling}
                    onClick={() => void onPrefill(true)}
                    className="font-medium text-fc-accent-ink underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    Refresh
                  </button>
                </div>
              )}
            </Field>
            <Field label="Advertiser" hint="The company behind the post.">
              <input className={inputClass} value={state.advertiser} onChange={(e) => set("advertiser", e.target.value)} />
            </Field>
            <Field label="Licensing">
              <select className={selectClass} value={state.licensingStatus} onChange={(e) => set("licensingStatus", e.target.value as LicensingStatus)}>
                {LICENSING_STATUSES.map((l) => (
                  <option key={l} value={l}>
                    {LICENSING_LABELS[l]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Section>

        <Section title="Media">
          <div role="radiogroup" aria-label="Media" className="flex flex-wrap gap-2">
            {(
              [
                ["hosted", "Upload video"],
                ["embed", "Embed from the platform"],
                ["none", "No media"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={state.mediaMode === mode}
                onClick={() => set("mediaMode", mode)}
                className={cx(
                  "h-9 rounded-full border px-3.5 text-sm font-medium",
                  state.mediaMode === mode ? "border-fc-accent-line bg-fc-accent-tint text-fc-accent-ink" : "border-fc-field bg-white text-fc-ink-2 hover:bg-fc-panel"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {state.mediaMode === "hosted" && (
            <div className="flex flex-col gap-3">
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-[#CFCFD8] bg-fc-panel px-4 py-6 text-center text-sm text-fc-ink-2 hover:border-fc-accent">
                <span className="font-medium">{state.media ? "Replace the video" : "Choose a video"}</span>
                <span className="text-xs text-fc-muted">MP4, MOV or WebM, up to 95 MB. The poster and thumbnail are taken from about 1 second in.</span>
                <input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm" className="sr-only" disabled={!!upload} onChange={(e) => void onFile(e.target.files?.[0])} />
              </label>
              {upload && (
                <div className="flex flex-col gap-1.5" role="status">
                  <span className="text-[13px] text-fc-ink-2">
                    {PHASE_LABEL[upload.phase]}
                    {upload.phase === "uploading" && upload.progress !== undefined ? ` ${Math.round(upload.progress * 100)}%` : ""}
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-fc-line">
                    <div className="h-full bg-fc-accent transition-[width]" style={{ width: `${Math.round((upload.progress ?? (upload.phase === "saving" ? 1 : 0.05)) * 100)}%` }} />
                  </div>
                </div>
              )}
              {state.media?.mode === "hosted" && (
                <p className="m-0 text-xs text-fc-muted">
                  Stored file {state.media.sha256.slice(0, 12)}…{state.media.width ? ` · ${state.media.width}×${state.media.height}` : ""}
                  {state.media.durationSeconds ? ` · ${formatDuration(state.media.durationSeconds)}` : ""}
                  {!state.media.hasThumb && " · no thumbnail"}
                </p>
              )}
            </div>
          )}

          {state.mediaMode === "embed" && (
            <div className="flex flex-col gap-2">
              <Field label="Embed link" hint="The platform's player link. YouTube, TikTok, Instagram, Facebook and Vimeo are allowed.">
                <input className={inputClass} type="url" value={state.embedUrl} onChange={(e) => set("embedUrl", e.target.value)} placeholder="https://www.youtube-nocookie.com/embed/…" />
              </Field>
              <div>
                <Button
                  size="sm"
                  disabled={!state.sourceUrl}
                  onClick={() => {
                    const embed = embedUrlFromSource(state.sourceUrl);
                    if (embed) set("embedUrl", embed);
                    else setError("Couldn't make an embed link from the source link. Paste the player link instead.");
                  }}
                >
                  Use the source link
                </Button>
              </div>
            </div>
          )}

          {state.mediaMode === "none" && <p className="m-0 text-[13px] text-fc-muted">The card shows the background colour and the caption.</p>}
        </Section>

        <Section title="Copy">
          <Field label="Hook" hint="The opening line, as viewers hear or read it.">
            <input className={inputClass} value={state.hook} onChange={(e) => set("hook", e.target.value)} placeholder="I stopped scrolling at 2am after one change" />
          </Field>
          <Field label="Accent phrase" hint="Part of the hook shown in the accent font. Leave empty for none.">
            <input className={inputClass} value={state.breakdown.hookAccent} onChange={(e) => setBreakdown("hookAccent", e.target.value)} />
            {state.hook.trim() && state.breakdown.hookAccent.trim() && <HookAccentPreview hook={state.hook} accent={state.breakdown.hookAccent} />}
          </Field>
          <Field label="Caption" hint="On-screen text or the post's caption. Shown on the card when there's no thumbnail.">
            <Textarea rows={3} value={state.caption} onChange={(e) => set("caption", e.target.value)} />
          </Field>
          <Field label="Card colour" hint="Shown while media loads, or when there's none." className="max-w-[220px]">
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Card colour" value={state.bg} onChange={(e) => set("bg", e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded-lg border border-fc-field bg-white p-1" />
              <input className={cx(inputClass, "font-mono")} value={state.bg} onChange={(e) => set("bg", e.target.value)} />
            </div>
          </Field>
        </Section>

        <Section title="Why it works" description="The breakdown users read on the item page.">
          <details className="rounded-xl border border-fc-line bg-fc-panel px-3.5 py-2.5 text-xs text-fc-ink-2">
            <summary className="cursor-pointer font-medium text-fc-ink">House format guide (labels &amp; style)</summary>
            <div className="mt-2.5 flex flex-col gap-2">
              <dl className="m-0 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {STRUCTURE_GUIDE.map((g) => (
                  <div key={g.label} className="flex gap-1.5">
                    <dt className="shrink-0 font-semibold text-fc-ink">{g.label}:</dt>
                    <dd className="m-0 text-fc-muted">{g.use}</dd>
                  </div>
                ))}
              </dl>
              <p className="m-0 border-t border-fc-line pt-2 text-fc-muted">
                Plain English, present tense, viewer&rsquo;s side. Describe what&rsquo;s on screen; no hype words (&ldquo;viral&rdquo;, &ldquo;insane&rdquo;). Use curly quotes (&ldquo; &rdquo;) and start the note with a verb.
              </p>
            </div>
          </details>
          <Field
            label="Summary"
            hint={`Two sentences: what the post does, then why it lands with the viewer. (${summarySentences} of 2)`}
          >
            <Textarea rows={3} value={state.breakdown.summary} onChange={(e) => setBreakdown("summary", e.target.value)} />
          </Field>
          <Field
            label="Points"
            hint={`Three or four, one per line. Each tied to something you can see or hear, then its effect. (${pointCount} of 3–4)`}
          >
            <Textarea rows={4} value={state.breakdown.points} onChange={(e) => setBreakdown("points", e.target.value)} />
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Specs" hint="Like 9:16 · 0:24 · voiceover · captions">
              <input className={inputClass} value={state.breakdown.specs} onChange={(e) => setBreakdown("specs", e.target.value)} />
            </Field>
            <Field label="Note" hint="One takeaway a marketer could reuse, starting with a verb.">
              <input className={inputClass} value={state.breakdown.note} onChange={(e) => setBreakdown("note", e.target.value)} />
            </Field>
          </div>

          <RowsEditor
            title="Structure"
            hint="Three to six parts covering the whole post, from 0 to the end. What happens: one sentence about what we see and hear. Short: up to six words for the timeline."
            rows={state.breakdown.segments}
            empty={nextSegment(state.breakdown.segments, durationSeconds)}
            onChange={(rows) => setBreakdown("segments", rows)}
            columns={[
              { key: "label", label: "Part", width: "118px", options: STRUCTURE_LABELS },
              { key: "start", label: "From (s)", width: "76px", number: true },
              { key: "end", label: "To (s)", width: "76px", number: true },
              { key: "text", label: "What happens" },
              { key: "short", label: "Short", width: "minmax(0,0.6fr)" },
            ]}
            actions={
              state.breakdown.segments.length === 0 && durationSeconds ? (
                <Button size="sm" variant="ghost" onClick={() => setBreakdown("segments", suggestSegments(durationSeconds))}>
                  Start from Hook, Problem, Demo, CTA
                </Button>
              ) : null
            }
          />
          <RowsEditor
            title="Transcript"
            hint="What's said or shown as text, line by line. Mark on-screen text with (on screen)."
            rows={state.breakdown.transcript}
            empty={{ start: 0, end: 0, text: "" }}
            onChange={(rows) => setBreakdown("transcript", rows)}
            columns={[
              { key: "start", label: "From (s)", width: "80px", number: true },
              { key: "end", label: "To (s)", width: "80px", number: true },
              { key: "text", label: "Line" },
            ]}
            actions={
              <Button size="sm" variant="ghost" onClick={() => setPasteOpen((open) => !open)}>
                {pasteOpen ? "Close paste" : "Paste transcript"}
              </Button>
            }
          />
          {pasteOpen && (
            <div className="flex flex-col gap-2 rounded-xl border border-fc-line bg-fc-panel p-3">
              <span className="text-xs text-fc-muted">Paste WEBVTT, SRT, “0:03 Line” timestamps, or one line per row.</span>
              <Textarea rows={4} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder={"0:00 I stopped scrolling at 2am\n0:03 after one change"} />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={!pasteText.trim()}
                  onClick={() => {
                    const parsed = parseTranscriptPaste(pasteText);
                    if (parsed.length) {
                      setBreakdown("transcript", parsed);
                      setPasteText("");
                      setPasteOpen(false);
                    }
                  }}
                >
                  Apply lines
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPasteOpen(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </Section>

        {history}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <div className="flex flex-col gap-3 rounded-[14px] border border-fc-line bg-white p-4">
          {error && <Notice>{error}</Notice>}
          {notice && !dirty && <Notice tone="success">{notice}</Notice>}
          <Button variant="primary" disabled={busy || !!upload || apps.length === 0 || (!dirty && !isNew)} onClick={() => void save()}>
            {busy ? "Saving…" : isNew ? "Save draft" : dirty ? "Save changes" : "Saved"}
          </Button>
          {isNew && <p className="m-0 text-xs text-fc-muted">New items are saved as drafts. Publish them once they&rsquo;re ready.</p>}
        </div>

        <FormatChecklist checks={checks} />

        {current && (
          <div className="rounded-[14px] border border-fc-line bg-white p-4">
            <StatusActions
              publishWarning={unmet.length ? `${unmet.length} format check${unmet.length === 1 ? " isn't" : "s aren't"} met yet.` : undefined}
              status={current.status}
              statusReason={current.statusReason}
              what="the item"
              disabled={dirty}
              disabledReason={dirty ? "Save your changes first." : app && app.status !== "published" && current.status === "draft" ? `Publish ${app.name} first (Apps tab).` : undefined}
              onChange={async (change) => {
                const result = await setItemStatusAction(current.id, change);
                if (result.ok) {
                  setCurrent(result.data);
                  router.refresh();
                }
                return result.ok ? { ok: true } : result;
              }}
            />
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-[14px] border border-fc-line bg-white p-4">
          <span className="text-sm font-semibold">Preview</span>
          <div className="relative mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-xl" style={{ background: state.bg }}>
            {state.mediaMode === "hosted" && videoSrc ? (
              <video key={videoSrc} src={videoSrc} poster={posterSrc} controls playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
            ) : state.mediaMode === "embed" && state.embedUrl.startsWith("https://") ? (
              <iframe
                key={state.embedUrl}
                src={state.embedUrl}
                title="Embed preview"
                className="absolute inset-0 h-full w-full border-0"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <span className="absolute inset-x-4 top-[22%] line-clamp-5 text-center text-[15px] font-semibold text-white">{state.caption || state.hook || "No media"}</span>
            )}
          </div>
          {app && (
            <p className="m-0 text-center text-xs text-fc-muted">
              {app.name} · {state.platform} · {state.format}
              {state.duration ? ` · ${state.duration}` : ""}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

function HookAccentPreview({ hook, accent }: { hook: string; accent: string }) {
  const idx = hook.toLowerCase().indexOf(accent.trim().toLowerCase());
  if (idx < 0) {
    return <p className="m-0 mt-1 text-xs text-fc-danger">“{accent.trim()}” isn&rsquo;t in the hook yet.</p>;
  }
  const end = idx + accent.trim().length;
  return (
    <p className="m-0 mt-1 text-xs text-fc-muted">
      Preview: {hook.slice(0, idx)}
      <span className="font-semibold italic text-fc-accent-ink">{hook.slice(idx, end)}</span>
      {hook.slice(end)}
    </p>
  );
}

function FormatChecklist({ checks }: { checks: FormatCheck[] }) {
  const done = checks.filter((c) => c.ok).length;
  return (
    <section aria-labelledby="format-check" className="flex flex-col gap-2.5 rounded-[14px] border border-fc-line bg-white p-4">
      <div className="flex items-center justify-between">
        <span id="format-check" className="text-sm font-semibold">
          Format check
        </span>
        <span className={cx("text-xs font-semibold", done === checks.length ? "text-[#1D6B3C]" : "text-fc-muted")}>
          {done} of {checks.length}
        </span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {checks.map((c) => (
          <li key={c.id} className="flex gap-2 text-[13px] leading-[18px]">
            <span
              aria-hidden="true"
              className={cx(
                "mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                c.ok ? "bg-[#E6F6EC] text-[#1D6B3C]" : "border border-fc-field text-transparent"
              )}
            >
              ✓
            </span>
            <span className="flex flex-col">
              <span className={c.ok ? "text-fc-ink-2" : "text-fc-ink"}>
                <span className="sr-only">{c.ok ? "Done: " : "To do: "}</span>
                {c.label}
              </span>
              {!c.ok && c.hint && <span className="text-xs text-fc-muted">{c.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface Column<T> {
  key: keyof T & string;
  label: string;
  width?: string;
  number?: boolean;
  /** A fixed set of values: shown as a select. */
  options?: readonly string[];
}

function RowsEditor<T extends object>({
  title,
  hint,
  rows,
  empty,
  columns,
  onChange,
  actions,
}: {
  title: string;
  hint?: string;
  rows: T[];
  empty: T;
  columns: Column<T>[];
  onChange: (rows: T[]) => void;
  actions?: ReactNode;
}) {
  const template = columns.map((c) => c.width ?? "minmax(0,1fr)").join(" ") + " 36px";
  return (
    <div className="flex flex-col gap-2">
      <div>
        <span className="text-[13px] font-medium text-fc-ink-2">{title}</span>
        {hint && <p className="m-0 text-xs text-fc-muted">{hint}</p>}
      </div>
      {rows.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="grid gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fc-label" style={{ gridTemplateColumns: template }}>
            {columns.map((c) => (
              <span key={c.key}>{c.label}</span>
            ))}
            <span />
          </div>
          {rows.map((row, i) => (
            <div key={i} className="grid items-center gap-2" style={{ gridTemplateColumns: template }}>
              {columns.map((c) => {
                const value = String((row as Record<string, unknown>)[c.key] ?? "");
                const set = (next: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [c.key]: c.number ? Number(next) || 0 : next } : r)));
                if (c.options) {
                  // Keep a value from before the standard labels visible, so it isn't lost silently.
                  const options = value && !c.options.includes(value) ? [value, ...c.options] : c.options;
                  return (
                    <select key={c.key} aria-label={`${title} ${i + 1}: ${c.label}`} className={cx(selectClass, "h-9")} value={value} onChange={(e) => set(e.target.value)}>
                      {!value && <option value="">Choose</option>}
                      {options.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  );
                }
                return (
                <input
                  key={c.key}
                  aria-label={`${title} ${i + 1}: ${c.label}`}
                  className={cx(inputClass, "h-9")}
                  type={c.number ? "number" : "text"}
                  step={c.number ? "0.1" : undefined}
                  min={c.number ? 0 : undefined}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                />
                );
              })}
              <button
                type="button"
                aria-label={`Remove ${title.toLowerCase()} row ${i + 1}`}
                onClick={() => onChange(rows.filter((_, j) => j !== i))}
                className="h-9 rounded-lg text-fc-muted hover:bg-fc-chip hover:text-fc-danger"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" onClick={() => onChange([...rows, { ...empty }])}>
          + Add a row
        </Button>
        {actions}
      </div>
    </div>
  );
}
