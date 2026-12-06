// The house format for "why it works" breakdowns (feectory-data:
// curation/WHY_IT_WORKS.md), as checks /admin shows before publishing.

import type { LicensingStatus } from "./types";

/** Structure labels, so a "Hook" in one breakdown means the same as in any other. */
export const STRUCTURE_LABELS = ["Hook", "Problem", "Setup", "Demo", "Proof", "Payoff", "Offer", "CTA"] as const;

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
  return [
    check("hook", "Hook, word for word", hook.length > 0, "Add the opening line."),
    check("accent", "Accent phrase is part of the hook", !accent || hook.toLowerCase().includes(accent.toLowerCase()), "Use words from the hook, or leave it empty."),
    check("summary", "Summary in two sentences", sentences === 2, sentences < 2 ? "Say what it does, then why it lands." : "Cut it to two sentences."),
    check("points", "Three or four points", points.length >= 3 && points.length <= 4, points.length < 3 ? "Add points tied to something you can see or hear." : "Keep the strongest four."),
    check("structure", "Structure covers the whole post", structure === null, structure ?? ""),
    check("specs", "Specs", input.specs.trim().length > 0, "Like 9:16 · 0:24 · voiceover · captions."),
    check("note", "A takeaway in the note", input.note.trim().length > 0, "One thing a marketer could reuse, starting with a verb."),
    check("licensing", "Licensing reviewed", input.licensingStatus !== "unreviewed", "Set it to Attribution only or Licensed."),
  ];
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
