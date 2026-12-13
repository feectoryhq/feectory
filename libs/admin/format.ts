// The house format for "why it works" breakdowns (feectory-data:
// curation/WHY_IT_WORKS.md), as checks /admin shows before publishing.

import type { TranscriptLine } from "@/types/dashboard";
import type { LicensingStatus } from "./types";

/** Structure labels, so a "Hook" in one breakdown means the same as in any other. */
export const STRUCTURE_LABELS = ["Hook", "Problem", "Setup", "Demo", "Proof", "Payoff", "Offer", "CTA"] as const;

/** Short guide for each standard structure label, shown in /admin. */
export const STRUCTURE_GUIDE: readonly { label: (typeof STRUCTURE_LABELS)[number]; use: string }[] = [
  { label: "Hook", use: "First 1–3 seconds that earn the view. Every video starts with one." },
  { label: "Problem", use: "The pain, frustration or situation the viewer recognises." },
  { label: "Setup", use: "Context or a story beat that isn't a problem (a skit's premise, a challenge)." },
  { label: "Demo", use: "The product in use: screen recording, hands on the phone." },
  { label: "Proof", use: "Results, reviews, numbers, before-and-after." },
  { label: "Payoff", use: "The punchline or emotional turn, when it isn't the demo." },
  { label: "Offer", use: "Price, trial, discount." },
  { label: "CTA", use: "The ask: download, link in bio, try it tonight." },
];

export interface Segment {
  label: string;
  start: number;
  end: number;
  text: string;
  short?: string;
}

export interface FormatInput {
  hook: string;
  hookAccent: string;
  summary: string;
  points: string[];
  segments: Segment[];
  specs: string;
  note: string;
  licensingStatus: LicensingStatus;
  /** Length in seconds, when known. */
  durationSeconds: number | null;
  /** Original post link and advertiser, checked when provided. */
  sourceUrl?: string;
  advertiser?: string;
  /** Whether the parent app is published, checked when provided. */
  appPublished?: boolean;
}

export interface FormatCheck {
  id: string;
  label: string;
  ok: boolean;
  /** What to fix, when it isn't ok. */
  hint?: string;
}

/** "0:24" or "24" to seconds; null if it isn't a length. */
export function parseDuration(value: string): number | null {
  const v = value.trim();
  const m = /^(\d+):([0-5]\d)$/.exec(v);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  if (/^\d+(\.\d+)?$/.test(v)) return Number(v);
  return null;
}

/** Sentences in a short text: ends of sentences, or 1 for text with none. */
export function countSentences(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  const ends = t.match(/[.!?…](?=["”’)]?(\s|$))/g)?.length ?? 0;
  return Math.max(1, ends);
}

const isLabel = (label: string) => (STRUCTURE_LABELS as readonly string[]).includes(label);

function structureProblem(segments: Segment[], duration: number | null): string | null {
  const parts = segments.filter((s) => s.label.trim() || s.text.trim());
  if (parts.length < 3 || parts.length > 6) return "Split the post into three to six parts.";
  const bad = parts.find((s) => !isLabel(s.label.trim()));
  if (bad) return `Use the standard labels (“${bad.label || "empty"}” isn't one).`;
  if (parts[0]!.label !== "Hook") return "Start with the Hook.";
  if (parts[0]!.start !== 0) return "The first part starts at 0.";
  for (let i = 0; i < parts.length; i++) {
    const s = parts[i]!;
    if (!(s.end > s.start)) return `“${s.label}” ends before it starts.`;
    if (!s.text.trim()) return `Describe what happens in “${s.label}”.`;
    const shortWords = (s.short ?? "").trim().split(/\s+/).filter(Boolean).length;
    if (shortWords > 6) return `Keep the short label for “${s.label}” to six words or fewer.`;
    const next = parts[i + 1];
    if (next && Math.abs(next.start - s.end) > 0.5) return `Leave no gap or overlap after “${s.label}”.`;
  }
  const end = parts[parts.length - 1]!.end;
  if (duration && Math.abs(end - duration) > 1) return `The last part should end at the video's length (${duration} s).`;
  return null;
}

/** The checklist, in the order of the format guide. */
export function formatChecks(input: FormatInput): FormatCheck[] {
  const hook = input.hook.trim();
  const accent = input.hookAccent.trim();
  const sentences = countSentences(input.summary);
  const points = input.points.map((p) => p.trim()).filter(Boolean);
  const structure = structureProblem(input.segments, input.durationSeconds);
  const check = (id: string, label: string, ok: boolean, hint: string): FormatCheck => (ok ? { id, label, ok } : { id, label, ok, hint });
  const checks: FormatCheck[] = [
    check("hook", "Hook, word for word", hook.length > 0, "Add the opening line."),
    check("accent", "Accent phrase is part of the hook", !accent || hook.toLowerCase().includes(accent.toLowerCase()), "Use words from the hook, or leave it empty."),
    check("summary", "Summary in two sentences", sentences === 2, sentences < 2 ? "Say what it does, then why it lands." : "Cut it to two sentences."),
    check("points", "Three or four points", points.length >= 3 && points.length <= 4, points.length < 3 ? "Add points tied to something you can see or hear." : "Keep the strongest four."),
    check("structure", "Structure covers the whole post", structure === null, structure ?? ""),
    check("specs", "Specs", input.specs.trim().length > 0, "Like 9:16 · 0:24 · voiceover · captions."),
    check("note", "A takeaway in the note", input.note.trim().length > 0, "One thing a marketer could reuse, starting with a verb."),
    check("licensing", "Licensing reviewed", input.licensingStatus !== "unreviewed", "Set it to Attribution only or Licensed."),
  ];
  if (input.sourceUrl !== undefined || input.advertiser !== undefined) {
    const hasSource = Boolean(input.sourceUrl?.trim()) && Boolean(input.advertiser?.trim());
    checks.push(check("source", "Source link and advertiser", hasSource, "Set the original post link and advertiser."));
  }
  if (input.appPublished !== undefined) {
    checks.push(check("app", "App is published", input.appPublished, "Publish the app first in the Apps tab."));
  }
  return checks;
}

/** House-format specs starter, like "9:16 · 0:24". */
export function formatSpecs(width: number | null | undefined, height: number | null | undefined, duration?: string): string {
  let aspect = "";
  if (width && height && width > 0 && height > 0) {
    const ratio = width / height;
    if (Math.abs(ratio - 9 / 16) < 0.08) aspect = "9:16";
    else if (Math.abs(ratio - 4 / 5) < 0.08) aspect = "4:5";
    else if (Math.abs(ratio - 1) < 0.08) aspect = "1:1";
    else if (Math.abs(ratio - 16 / 9) < 0.08) aspect = "16:9";
    else aspect = `${Math.round(width)}×${Math.round(height)}`;
  }
  return [aspect, duration?.trim() || ""].filter(Boolean).join(" · ");
}

function parseCueTime(raw: string): number | null {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/.exec(raw.trim());
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = m[4] ? Number(m[4].padEnd(3, "0")) : 0;
  return Math.round((h * 3600 + min * 60 + sec + ms / 1000) * 10) / 10;
}

/**
 * Parses pasted WEBVTT / SRT captions, "0:03 Line" rows, or plain lines into
 * TranscriptLine[] so curators don't have to type every row by hand.
 */
export function parseTranscriptPaste(raw: string): TranscriptLine[] {
  const text = raw.replace(/\r\n?/g, "\n").trim();
  if (!text) return [];

  if (text.includes("-->")) {
    const out: TranscriptLine[] = [];
    for (const block of text.split(/\n{2,}/)) {
      const lines = block
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length || /^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(lines[0]!)) continue;
      const idx = lines.findIndex((l) => l.includes("-->"));
      if (idx < 0) continue;
      const [left, right] = lines[idx]!.split("-->");
      const start = left ? parseCueTime(left) : null;
      const end = right ? parseCueTime(right.trim().split(/\s+/)[0] ?? "") : null;
      const body = lines
        .slice(idx + 1)
        .join(" ")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (start !== null && end !== null && body) out.push({ start, end: Math.max(start, end), text: body });
    }
    if (out.length) return out;
  }

  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const parsed: TranscriptLine[] = [];
  for (const line of lines) {
    const range = /^(\d+:[0-5]\d)\s*[-–]\s*(\d+:[0-5]\d)\s+(.+)$/.exec(line);
    if (range) {
      const start = parseDuration(range[1]!) ?? 0;
      const end = Math.max(start, parseDuration(range[2]!) ?? start);
      parsed.push({ start, end, text: range[3]!.trim() });
      continue;
    }
    const single = /^(\d+:[0-5]\d)\s+(.+)$/.exec(line);
    if (single) {
      const start = parseDuration(single[1]!) ?? 0;
      parsed.push({ start, end: start, text: single[2]!.trim() });
      continue;
    }
    parsed.push({ start: 0, end: 0, text: line });
  }
  // Fill single-timestamp end times from the next line's start.
  for (let i = 0; i < parsed.length - 1; i++) {
    const cur = parsed[i]!;
    const next = parsed[i + 1]!;
    if (cur.end === cur.start && next.start > cur.start) cur.end = next.start;
  }
  return parsed;
}

/** Standard parts for a video of this length: Hook, Problem, Demo, CTA. */
export function suggestSegments(durationSeconds: number): Segment[] {
  const d = Math.max(4, Math.round(durationSeconds));
  const hookEnd = Math.min(3, Math.max(1, Math.round(d * 0.15)));
  const problemEnd = Math.max(hookEnd + 1, Math.round(d * 0.35));
  const ctaStart = Math.max(problemEnd + 1, Math.round(d * 0.82));
  return [
    { label: "Hook", start: 0, end: hookEnd, text: "", short: "" },
    { label: "Problem", start: hookEnd, end: problemEnd, text: "", short: "" },
    { label: "Demo", start: problemEnd, end: ctaStart, text: "", short: "" },
    { label: "CTA", start: ctaStart, end: d, text: "", short: "" },
  ];
}

const ROW_ORDER = ["Hook", "Problem", "Demo", "CTA"] as const;

/**
 * The row "Add a row" appends: it starts where the last part ends and, when
 * the length is known, runs to the end of the video, so the curator only
 * trims it. The first row is a 3-second Hook; later rows take the next
 * standard part not used yet.
 */
export function nextSegment(rows: Segment[], durationSeconds: number | null): Segment {
  const last = rows.at(-1);
  const start = last ? Math.max(last.start, last.end) : 0;
  const used = new Set(rows.map((r) => r.label));
  const label = ROW_ORDER.find((l) => !used.has(l)) ?? "Demo";
  const d = durationSeconds && durationSeconds > 0 ? durationSeconds : null;
  const end = !last ? Math.min(3, d ?? 3) : d && d > start ? d : start + 3;
  return { label, start, end, text: "", short: "" };
}
