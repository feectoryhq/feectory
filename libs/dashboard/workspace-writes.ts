// Pure pieces of WorkspaceProvider's project writes, kept here so they can be
// tested without a browser. Project briefs and reference lists are changed
// through field-level RPCs (supabase/migrations/202612110003_project_field_updates.sql)
// rather than by writing whole values back, so a change made elsewhere (for
// example by an assistant through MCP) is never silently overwritten.

import type { ProjectBrief, ProjectListField, ReferenceUse } from "@/types/dashboard";

/** Reload the workspace on focus at most this often. */
export const RELOAD_THROTTLE_MS = 15_000;

/** Most IDs one project list holds (same cap as the database). */
export const MAX_PROJECT_LIST = 200;

export const BRIEF_CONFLICT_MESSAGE = "This brief was changed elsewhere (maybe by your assistant). We reloaded it; your last edit wasn't saved.";

export type ProjectListColumn = "ref_ids" | "hook_ids" | "slideshow_ids";

export const LIST_COLUMNS: Record<ProjectListField, ProjectListColumn> = { refIds: "ref_ids", hookIds: "hook_ids", slideshowIds: "slideshow_ids" };

/**
 * Whether a focus or visibility change should reload: not while writes are
 * pending (that would replace optimistic state with a half-written database),
 * and not more than once per throttle window.
 */
export function shouldReload({ now, lastLoad, pendingWrites }: { now: number; lastLoad: number; pendingWrites: number }): boolean {
  return pendingWrites === 0 && now - lastLoad >= RELOAD_THROTTLE_MS;
}

/** `current` with the new IDs added (start or end), skipping ones already there and anything past the cap. */
export function addIds(current: readonly string[], ids: readonly string[], prepend = false): { next: string[]; added: string[] } {
  const added: string[] = [];
  for (const id of ids) {
    if (current.includes(id) || added.includes(id)) continue;
    if (current.length + added.length >= MAX_PROJECT_LIST) break;
    added.push(id);
  }
  return { next: prepend ? [...added, ...current] : [...current, ...added], added };
}

export function removeIds(current: readonly string[], ids: readonly string[]): string[] {
  return current.filter((id) => !ids.includes(id));
}

/** Reference labels with new IDs labelled `use` and removed IDs dropped. */
export function updateUses(uses: Record<string, ReferenceUse | "">, { added = [], removed = [], use }: { added?: string[]; removed?: string[]; use?: ReferenceUse | null }) {
  const next = { ...uses };
  for (const id of removed) delete next[id];
  if (use) for (const id of added) next[id] = use;
  return next;
}

export type BriefRpcResult = { found: false } | { found: true; conflict: boolean; brief: Partial<ProjectBrief>; briefRev: number };

/** Reads project_set_brief_fields' jsonb result. */
export function parseBriefResult(data: unknown): BriefRpcResult {
  if (!data || typeof data !== "object" || (data as { found?: unknown }).found !== true) return { found: false };
  const d = data as { conflict?: unknown; brief?: unknown; brief_rev?: unknown };
  return {
    found: true,
    conflict: d.conflict === true,
    brief: d.brief && typeof d.brief === "object" ? (d.brief as Partial<ProjectBrief>) : {},
    briefRev: Number(d.brief_rev) || 0,
  };
}

/**
 * The brief revision each project was loaded at, so a save from this tab can
 * say which version it edited. Saves from the same tab are queued, so each one
 * expects the revision the previous save will produce.
 */
export class BriefRevisions {
  private revs = new Map<string, number>();

  /** Forget everything and take the revisions from a fresh load. */
  reset(entries: Iterable<[string, number]>): void {
    this.revs = new Map(entries);
  }

  set(projectId: string, rev: number): void {
    this.revs.set(projectId, rev);
  }

  get(projectId: string): number {
    return this.revs.get(projectId) ?? 0;
  }

  /** The revision a save queued now should expect; assumes the save succeeds. */
  claim(projectId: string): number {
    const rev = this.get(projectId);
    this.revs.set(projectId, rev + 1);
    return rev;
  }
}
