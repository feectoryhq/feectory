// The person's projects: list, read, create, change the brief and attach
// references. Project changes go through the field-level RPCs (store.ts), so
// they never overwrite what the dashboard saved in the meantime.

import { routes } from "@/libs/dashboard/routes";
import { APP_COLORS, EMPTY_BRIEF } from "@/libs/dashboard/project-data";
import { slideshowSummary, targetAppFor, type CatalogIndex } from "../catalog-queries";
import { paginate, queryKey } from "../cursor";
import { ToolError, notFound } from "../errors";
import {
  AddProjectReferencesInput,
  AddProjectReferencesOutput,
  CreateProjectInput,
  CreateProjectOutput,
  GetProjectInput,
  GetProjectOutput,
  ListProjectsInput,
  ListProjectsOutput,
  MAX_OWN_DEPTH,
  UpdateProjectBriefInput,
  UpdateProjectBriefOutput,
  type BriefInput,
  type DraftSummary,
} from "../schemas";
import { StoreError, type BriefResult, type DraftRow, type ProjectRow } from "../store";
import { IDEMPOTENT_WRITE, READ_ONLY, UNTRUSTED, WRITE, defineTool, reading, saving } from "./types";
import { ownItem } from "./workspace";

/** Projects one person can have before create_project refuses. */
export const MAX_PROJECTS = 200;
/** Drafts get_project lists. */
const DRAFTS_SHOWN = 20;

export const projectUrl = (siteUrl: string, id: string) => `${siteUrl}${routes.project(id)}`;

const MENTION = /@\[([^\]\n]{0,200})\]\(([^)\s]{0,200})\)/g;

/** Keeps `@[label](itemId)` mentions of published items; others become their label. */
export function sanitizeMentions(text: string, index: CatalogIndex): string {
  return text.replace(MENTION, (whole, label: string, id: string) => (index.item(id) ? whole : label));
}

export function sanitizeBrief(brief: BriefInput, index: CatalogIndex): BriefInput {
  const out: BriefInput = {};
  for (const [key, value] of Object.entries(brief) as [keyof BriefInput, string | undefined][]) {
    if (typeof value === "string") out[key] = sanitizeMentions(value, index);
  }
  return out;
}

const fullBrief = (brief: Record<string, string>) => ({ ...EMPTY_BRIEF, ...brief });

export function draftSummary(d: DraftRow, siteUrl: string): DraftSummary {
  return {
    id: d.id,
    kind: d.kind,
    title: d.title,
    source: d.source,
    clientName: d.clientName,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    url: `${projectUrl(siteUrl, d.projectId)}#drafts`,
  };
}

function projectSummary(p: ProjectRow, siteUrl: string) {
  return {
    id: p.id,
    name: p.name,
    status: p.status,
    format: p.format ?? null,
    targetApp: p.targetApp?.name ?? null,
    updatedAt: p.updatedAt,
    draftCount: p.draftCount,
    url: projectUrl(siteUrl, p.id),
  };
}

/** Over the brief column's size check (32 KB). */
function isTooLarge(error: unknown): boolean {
  return error instanceof StoreError && error.code === "23514";
}

function tooLarge(): ToolError {
  return new ToolError("limit_reached", "That would make the brief larger than 32 KB. Shorten it and try again.");
}

/** A brief write; a brief over the column's size check becomes a clear limit error. */
function writeBrief(run: () => Promise<BriefResult>): Promise<BriefResult> {
  return saving(async () => {
    try {
      return await run();
    } catch (error) {
      if (isTooLarge(error)) throw tooLarge();
      throw error;
    }
  });
}

export const listProjects = defineTool({
  name: "list_projects",
  title: "List projects",
  description: "The person's projects, most recently updated first, with status, target app and how many drafts each has.",
  input: ListProjectsInput,
  output: ListProjectsOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const rows = await reading(() => ctx.store.projects());
    const filtered = input.status ? rows.filter((p) => p.status === input.status) : rows;
    const page = paginate(filtered, {
      cursor: input.cursor,
      limit: input.limit ?? 50,
      depth: MAX_OWN_DEPTH,
      key: queryKey({ tool: "projects", status: input.status || "" }),
    });
    const projects = page.rows.map((p) => projectSummary(p, ctx.siteUrl));
    return {
      summary: `${filtered.length} ${filtered.length === 1 ? "project" : "projects"}.`,
      data: { projects, nextCursor: page.nextCursor, truncated: page.truncated },
    };
  },
});

export const getProject = defineTool({
  name: "get_project",
  title: "Get a project",
  description:
    "One of the person's projects: its brief (goal, audience, hook angle, CTA, deliverables), its references (Library items with " +
    "how each is used), attached hooks and slideshows, and its latest drafts. " +
    UNTRUSTED,
  input: GetProjectInput,
  output: GetProjectOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const [project, index] = await Promise.all([reading(() => ctx.store.project(input.project_id)), ctx.catalog()]);
    if (!project) throw notFound("project");
    const drafts = input.include_drafts === false ? undefined : await reading(() => ctx.store.drafts(project.id, DRAFTS_SHOWN));
    const references = project.refIds.map((id) => {
      const item = ownItem(index, id, ctx.siteUrl);
      return "available" in item ? item : { ...item, use: project.refUses[id] || "" };
    });
    const hooks = project.hookIds.map((id) => {
      const hook = index.hook(id);
      return hook ? { id: hook.id, line: hook.line, character: hook.character } : { id, available: false as const };
    });
    const slideshows = project.slideshowIds.map((id) => {
      const show = index.slideshow(id);
      return show ? slideshowSummary(show, ctx.siteUrl) : { id, available: false as const };
    });
    return {
      summary: `“${project.name}” (${project.status}): ${references.length} references, ${project.draftCount} drafts.`,
      data: {
        project: {
          ...projectSummary(project, ctx.siteUrl),
          brief: fullBrief(project.brief as Record<string, string>),
          references,
          hooks,
          slideshows,
          ...(drafts && { drafts: drafts.map((d) => draftSummary(d, ctx.siteUrl)) }),
        },
      },
    };
  },
});

export const createProject = defineTool({
  name: "create_project",
  title: "Create a project",
  description:
    "Start a project for the person, optionally with a target app, a brief and Library items as references. Each call creates a " +
    "new project, so check list_projects first when the person may already have one for this.",
  input: CreateProjectInput,
  output: CreateProjectOutput,
  annotations: WRITE,
  async run(input, ctx) {
    const [index, existing] = await Promise.all([ctx.catalog(), reading(() => ctx.store.projects())]);
    if (existing.length >= MAX_PROJECTS) {
      throw new ToolError("limit_reached", `The person already has ${MAX_PROJECTS} projects. Ask them to delete old ones in Feectory first.`);
    }
    const refIds: string[] = [];
    const skipped: { id: string; reason: string }[] = [];
    for (const id of input.reference_item_ids || []) {
      if (refIds.includes(id)) continue;
      if (index.item(id)) refIds.push(id);
      else skipped.push({ id, reason: "not_found" });
    }
    const { id } = await saving(() =>
      ctx.store.createProject({
        name: input.name,
        status: input.status ?? "Idea",
        format: input.format || null,
        targetApp: input.target_app ? targetAppFor(index, input.target_app.name, APP_COLORS) : null,
        brief: input.brief ? sanitizeBrief(input.brief, index) : {},
        refIds,
      })
    );
    const url = projectUrl(ctx.siteUrl, id);
    const note = skipped.length ? ` ${skipped.length} reference ${skipped.length === 1 ? "ID wasn't" : "IDs weren't"} found and skipped.` : "";
    return { summary: `Created the project “${input.name}”: ${url}.${note}`, data: { project: { id, name: input.name, url }, skipped } };
  },
});

export const updateProjectBrief = defineTool({
  name: "update_project_brief",
  title: "Update a project brief",
  description:
    'Change a project\'s brief. With mode "merge" (the default) only the fields sent change and the others stay as they are. ' +
    'With mode "replace", every field not sent is cleared: only use it when the person asked to rewrite the whole brief.',
  input: UpdateProjectBriefInput,
  output: UpdateProjectBriefOutput,
  annotations: IDEMPOTENT_WRITE,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const brief = sanitizeBrief(input.brief, index);
    const result = await writeBrief(() =>
      input.mode === "replace" ? ctx.store.replaceBrief(input.project_id, brief) : ctx.store.setBriefFields(input.project_id, brief)
    );
    if (!result.found) throw notFound("project");
    const url = projectUrl(ctx.siteUrl, input.project_id);
    const fields = Object.keys(brief).join(", ");
    return {
      summary: input.mode === "replace" ? `Replaced the brief: ${url}` : `Updated ${fields} in the brief: ${url}`,
      data: { project: { id: input.project_id, url, brief: fullBrief(result.brief) } },
    };
  },
});

export const addProjectReferences = defineTool({
  name: "add_project_references",
  title: "Add references to a project",
  description:
    "Attach Library items (item_ids), hook clips (hook_ids) or slideshows (slideshow_ids) to a project. IDs already attached are " +
    "left as they are; unknown IDs are skipped. `use` labels the newly added Library items (e.g. Opener, Tone, Structure).",
  input: AddProjectReferencesInput,
  output: AddProjectReferencesOutput,
  annotations: IDEMPOTENT_WRITE,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const skipped: { id: string; reason: string }[] = [];
    const known = (ids: string[] | undefined, exists: (id: string) => boolean) =>
      [...new Set(ids || [])].filter((id) => {
        if (exists(id)) return true;
        skipped.push({ id, reason: "not_found" });
        return false;
      });
    const lists = {
      ref_ids: known(input.item_ids, (id) => Boolean(index.item(id))),
      hook_ids: known(input.hook_ids, (id) => Boolean(index.hook(id))),
      slideshow_ids: known(input.slideshow_ids, (id) => Boolean(index.slideshow(id))),
    };
    if (!input.item_ids?.length && !input.hook_ids?.length && !input.slideshow_ids?.length) {
      throw new ToolError("invalid_input", "Send at least one of item_ids, hook_ids or slideshow_ids.");
    }

    const project = await reading(() => ctx.store.project(input.project_id));
    if (!project) throw notFound("project");

    const added = { items: [] as string[], hooks: [] as string[], slideshows: [] as string[] };
    const keys = { ref_ids: "items", hook_ids: "hooks", slideshow_ids: "slideshows" } as const;
    await saving(async () => {
      for (const list of Object.keys(lists) as (keyof typeof lists)[]) {
        if (!lists[list].length) continue;
        const result = await ctx.store.addToProject(input.project_id, list, lists[list], list === "ref_ids" ? input.use ?? null : null);
        if (!result.found) throw notFound("project");
        added[keys[list]] = result.added;
        for (const id of result.skipped) skipped.push({ id, reason: "project_full" });
      }
    });
    const count = added.items.length + added.hooks.length + added.slideshows.length;
    const url = projectUrl(ctx.siteUrl, input.project_id);
    return {
      summary: `Added ${count} ${count === 1 ? "reference" : "references"} to “${project.name}”${skipped.length ? `, skipped ${skipped.length}` : ""}: ${url}`,
      data: { added, skipped, url },
    };
  },
});
