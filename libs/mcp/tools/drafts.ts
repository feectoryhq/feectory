// Drafts an assistant saves to a project: hook lines, scripts and slideshows.
// Feectory makes no model calls; the assistant writes the content and these
// tools store it in a fixed, versioned shape the project page can render.

import { ToolError, notFound } from "../errors";
import {
  SaveDraftOutput,
  SaveHookDraftInput,
  SaveScriptDraftInput,
  SaveSlideshowDraftInput,
  type DraftKind,
  type HookDraftBody,
  type ScriptDraftBody,
  type SlideshowDraftBody,
} from "../schemas";
import { StoreError } from "../store";
import { WRITE, defineTool, saving, type ToolContext } from "./types";
import { draftSummary } from "./projects";

/** Slide backgrounds used when the assistant doesn't pick one, so a draft always renders the same way. */
export const SLIDE_PALETTE = ["#3B3F52", "#2F4A47", "#6B4E46", "#3F4E63", "#5A4763", "#4F5D4A", "#6A5A3E"] as const;

const KIND_LABEL: Record<DraftKind, string> = { hook: "hook draft", script: "script", slideshow: "slideshow draft" };

async function save(ctx: ToolContext, args: { projectId: string; draftId?: string; kind: DraftKind; title: string | null; body: Record<string, unknown> }) {
  const clientName = await ctx.clientName();
  const row = await saving(async () => {
    try {
      return await ctx.store.saveDraft({
        projectId: args.projectId,
        kind: args.kind,
        title: args.title,
        body: args.body,
        draftId: args.draftId ?? null,
        clientId: ctx.clientId,
        clientName,
      });
    } catch (error) {
      if (error instanceof StoreError && error.code === "23503") throw notFound("project");
      if (error instanceof StoreError && error.message.includes("draft_limit")) {
        throw new ToolError("limit_reached", "This project already holds 200 drafts. Ask the person to delete some on the project page first.");
      }
      throw error;
    }
  });
  if (!row) throw notFound(`${KIND_LABEL[args.kind]} in that project`);
  const draft = draftSummary(row, ctx.siteUrl);
  const verb = args.draftId ? "Replaced" : "Saved";
  return {
    summary: `${verb} the ${KIND_LABEL[args.kind]} “${draft.title}”. The person can see it on the project page: ${draft.url}`,
    data: { draft, replaced: Boolean(args.draftId) },
  };
}

const DRAFT_NOTE =
  "Saves to one of the person's projects (see list_projects); the draft shows on the project page. With draft_id, replaces that " +
  "draft (the page keeps the previous version for undo); without it, adds a new one.";

export const saveHookDraft = defineTool({
  name: "save_hook_draft",
  title: "Save hook lines to a project",
  description: `Save written hook lines (opening lines for videos or posts), each with an optional angle and the Library item it was modelled on. ${DRAFT_NOTE}`,
  input: SaveHookDraftInput,
  output: SaveDraftOutput,
  annotations: WRITE,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const body: HookDraftBody = {
      hooks: input.hooks.map((h) => ({
        text: h.text,
        ...(h.angle && { angle: h.angle }),
        ...(h.reference_item_id && index.item(h.reference_item_id) && { referenceItemId: h.reference_item_id }),
      })),
    };
    const title = input.title || (input.draft_id ? null : "Hook ideas");
    return save(ctx, { projectId: input.project_id, draftId: input.draft_id, kind: "hook", title, body });
  },
});

export const saveScriptDraft = defineTool({
  name: "save_script_draft",
  title: "Save a script to a project",
  description: `Save a video script as timed sections (voiceover, on-screen text, visual), with an optional caption and the Library items it draws on. ${DRAFT_NOTE}`,
  input: SaveScriptDraftInput,
  output: SaveDraftOutput,
  annotations: WRITE,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const body: ScriptDraftBody = {
      ...(input.format && { format: input.format }),
      ...(input.duration_seconds !== undefined && { durationSeconds: input.duration_seconds }),
      ...(input.caption && { caption: input.caption }),
      referenceItemIds: [...new Set(input.reference_item_ids || [])].filter((id) => index.item(id)),
      sections: input.sections.map((s) => ({
        label: s.label,
        ...(s.start !== undefined && { start: s.start }),
        ...(s.end !== undefined && { end: s.end }),
        ...(s.voiceover && { voiceover: s.voiceover }),
        ...(s.on_screen_text && { onScreenText: s.on_screen_text }),
        ...(s.visual && { visual: s.visual }),
      })),
    };
    return save(ctx, { projectId: input.project_id, draftId: input.draft_id, kind: "script", title: input.title, body });
  },
});

export const saveSlideshowDraft = defineTool({
  name: "save_slideshow_draft",
  title: "Save a slideshow to a project",
  description:
    "Save a photo-carousel slideshow as structured slides (text, role in the sequence, a note on why it's there, optional hex " +
    `background). The project page renders it like the Library's slideshows. ${DRAFT_NOTE}`,
  input: SaveSlideshowDraftInput,
  output: SaveDraftOutput,
  annotations: WRITE,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const reference = input.reference_slideshow_id && index.slideshow(input.reference_slideshow_id) ? input.reference_slideshow_id : undefined;
    const body: SlideshowDraftBody = {
      platform: input.platform,
      ...(input.caption && { caption: input.caption }),
      ...(reference && { referenceSlideshowId: reference }),
      slides: input.slides.map((s, i) => ({
        text: s.text,
        role: s.role || "",
        note: s.note || "",
        bg: s.bg?.toUpperCase() || SLIDE_PALETTE[i % SLIDE_PALETTE.length],
      })),
    };
    return save(ctx, { projectId: input.project_id, draftId: input.draft_id, kind: "slideshow", title: input.title, body });
  },
});
