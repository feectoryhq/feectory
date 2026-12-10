// Project drafts (hooks, scripts, slideshows) as the project page shows them.
// Assistants write them through MCP; body shapes are defined with the MCP
// schemas (libs/mcp/schemas.ts, body_version 1). Bodies are read defensively,
// so a malformed or newer body renders as empty instead of breaking the page.

import type { DraftKind, HookDraftBody, ScriptDraftBody, SlideshowDraftBody } from "@/libs/mcp/schemas";

export type { DraftKind };

export interface ProjectDraft {
  id: string;
  kind: DraftKind;
  title: string;
  body: Record<string, unknown>;
  hasPrevious: boolean;
  source: "app" | "mcp";
  clientName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Columns the page selects; `previous_body` only to know whether Undo applies. */
export const DRAFT_COLUMNS = "id, kind, title, body, previous_body, source, client_name, created_at, updated_at";

export interface DraftDbRow {
  id: string;
  kind: DraftKind;
  title: string;
  body: Record<string, unknown> | null;
  previous_body: unknown;
  source: string;
  client_name: string | null;
  created_at: string;
  updated_at: string;
}

export function draftFromRow(row: DraftDbRow): ProjectDraft {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body && typeof row.body === "object" ? row.body : {},
    hasPrevious: row.previous_body != null,
    source: row.source === "mcp" ? "mcp" : "app",
    clientName: row.client_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const DRAFT_KINDS: { kind: DraftKind; label: string; plural: string }[] = [
  { kind: "hook", label: "Hooks", plural: "hook drafts" },
  { kind: "script", label: "Scripts", plural: "scripts" },
  { kind: "slideshow", label: "Slideshows", plural: "slideshows" },
];

/** Projects page and tabs: drafts per kind. */
export function countByKind(drafts: readonly ProjectDraft[]): Record<DraftKind, number> {
  const counts: Record<DraftKind, number> = { hook: 0, script: 0, slideshow: 0 };
  for (const d of drafts) counts[d.kind] += 1;
  return counts;
}

/** "From Claude", "From your assistant" or "You". */
export function sourceLabel(draft: Pick<ProjectDraft, "source" | "clientName">): string {
  if (draft.source === "app") return "You";
  return draft.clientName ? `From ${draft.clientName}` : "From your assistant";
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function hookBody(body: Record<string, unknown>): HookDraftBody {
  return {
    hooks: arr(body.hooks)
      .map(obj)
      .map((h) => ({ text: str(h.text), angle: str(h.angle) || undefined, referenceItemId: str(h.referenceItemId) || undefined }))
      .filter((h) => h.text),
  };
}

export function scriptBody(body: Record<string, unknown>): ScriptDraftBody {
  return {
    format: str(body.format) || undefined,
    durationSeconds: num(body.durationSeconds),
    caption: str(body.caption) || undefined,
    referenceItemIds: arr(body.referenceItemIds).filter((id): id is string => typeof id === "string"),
    sections: arr(body.sections)
      .map(obj)
      .map((s) => ({
        label: str(s.label),
        start: num(s.start),
        end: num(s.end),
        voiceover: str(s.voiceover) || undefined,
        onScreenText: str(s.onScreenText) || undefined,
        visual: str(s.visual) || undefined,
      })),
  };
}

const HEX = /^#[0-9a-fA-F]{6}$/;

export function slideshowBody(body: Record<string, unknown>): SlideshowDraftBody {
  return {
    platform: body.platform === "Instagram" ? "Instagram" : "TikTok",
    caption: str(body.caption) || undefined,
    referenceSlideshowId: str(body.referenceSlideshowId) || undefined,
    slides: arr(body.slides)
      .map(obj)
      .map((s) => ({ text: str(s.text), role: str(s.role), note: str(s.note), bg: HEX.test(str(s.bg)) ? str(s.bg) : "#3B3F52" })),
  };
}

/** "0:05" for seconds. */
export function clock(seconds: number | undefined): string {
  if (seconds === undefined) return "";
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The draft as plain text, for Copy. */
export function draftText(draft: Pick<ProjectDraft, "kind" | "title" | "body">): string {
  const lines: string[] = draft.title ? [draft.title, ""] : [];
  if (draft.kind === "hook") {
    hookBody(draft.body).hooks.forEach((h, i) => lines.push(`${i + 1}. ${h.text}${h.angle ? ` (${h.angle})` : ""}`));
  } else if (draft.kind === "script") {
    const b = scriptBody(draft.body);
    for (const s of b.sections) {
      const time = s.start !== undefined ? ` [${clock(s.start)}${s.end !== undefined ? `–${clock(s.end)}` : ""}]` : "";
      lines.push(`${s.label}${time}`);
      if (s.voiceover) lines.push(`Voiceover: ${s.voiceover}`);
      if (s.onScreenText) lines.push(`On screen: ${s.onScreenText}`);
      if (s.visual) lines.push(`Visual: ${s.visual}`);
      lines.push("");
    }
    if (b.caption) lines.push(`Caption: ${b.caption}`);
  } else {
    const b = slideshowBody(draft.body);
    b.slides.forEach((s, i) => lines.push(`${i + 1}. ${s.text}${s.role ? ` (${s.role})` : ""}`));
    if (b.caption) lines.push("", `Caption: ${b.caption}`);
  }
  return lines.join("\n").trim();
}

/** "just now", "5 min ago", "3 h ago", "2 d ago", then "Nov 3". */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const minutes = Math.round((now - t) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
