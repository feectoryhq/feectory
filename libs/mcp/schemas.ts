// Input and output schemas for the MCP tools, and the draft body shapes shared
// with the project page. The SDK turns these into JSON Schema for clients and
// validates every call against them.

import { z } from "zod";

// Limits -----------------------------------------------------------------------

/** Most catalog items one page can return. */
export const MAX_PAGE = 20;
/** Most results a single catalog query can page through. */
export const MAX_DEPTH = 100;
/** Same, for the apps list. */
export const MAX_APPS_DEPTH = 200;
/** Page size and depth for the person's own data. */
export const MAX_OWN_PAGE = 50;
export const MAX_OWN_DEPTH = 500;

// Shared pieces ------------------------------------------------------------------

const itemId = z.string().trim().min(1).max(200).describe("A Library item ID, e.g. from search_library.");
const uuid = z.string().uuid();
const cursor = z.string().max(500).optional().describe("nextCursor from the previous page.");
const PLATFORMS = ["TikTok", "Instagram", "Meta", "YouTube"] as const;
const KINDS = ["Ad", "Organic"] as const;
export const REFERENCE_USE_VALUES = ["Opener", "Tone", "Structure", "Pacing", "Format", "CTA", "Visuals"] as const;
const PROJECT_STATUSES = ["Idea", "In progress", "Published"] as const;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** A brief field: light markdown, as BriefEditor writes it. */
const briefText = z.string().max(4000);
export const BriefInput = z
  .object({
    goal: briefText.optional(),
    audience: briefText.optional(),
    hookAngle: briefText.optional(),
    cta: briefText.optional(),
    deliverables: briefText.optional(),
  })
  .strict()
  .describe("Brief fields. Light markdown: **bold**, _italic_, [text](url), @[label](itemId) mentions, '- ' bullets.");
export type BriefInput = z.infer<typeof BriefInput>;

// Read tool inputs ----------------------------------------------------------------

export const SearchLibraryInput = {
  query: z.string().trim().max(200).optional().describe("Words to look for in hooks, captions, apps, formats and breakdowns."),
  app_slug: z.string().trim().min(1).max(120).optional(),
  platform: z.enum(PLATFORMS).optional(),
  kind: z.enum(KINDS).optional(),
  format: z.string().trim().min(1).max(40).optional(),
  published_after: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional(),
  sort: z.enum(["relevance", "newest"]).optional(),
  limit: z.number().int().min(1).max(MAX_PAGE).optional(),
  cursor,
};

export const GetItemInput = {
  item_id: itemId,
  include_transcript: z.boolean().optional().describe("Include the timed transcript (default true)."),
  include_media: z.boolean().optional().describe("Include a short-lived video link (counts against the daily media limit)."),
};

export const ListAppsInput = {
  group: z.string().trim().min(1).max(60).optional(),
  query: z.string().trim().max(120).optional(),
  limit: z.number().int().min(1).max(MAX_OWN_PAGE).optional(),
  cursor,
};

export const ListAppItemsInput = {
  app_slug: z.string().trim().min(1).max(120),
  content: z.enum(["posts", "slideshows"]).optional(),
  kind: z.enum(KINDS).optional(),
  platform: z.enum(PLATFORMS).optional(),
  limit: z.number().int().min(1).max(MAX_PAGE).optional(),
  cursor,
};

export const GetSlideshowInput = { slideshow_id: z.string().trim().min(1).max(200) };

export const OwnListInput = {
  limit: z.number().int().min(1).max(MAX_OWN_PAGE).optional(),
  cursor,
};

export const GetCollectionInput = { collection_id: uuid, ...OwnListInput };

export const ListProjectsInput = { status: z.enum(PROJECT_STATUSES).optional(), ...OwnListInput };

export const GetProjectInput = { project_id: uuid, include_drafts: z.boolean().optional() };

// Write tool inputs ------------------------------------------------------------------

export const SaveItemInput = { item_id: itemId, collection_id: uuid.optional() };

export const CreateProjectInput = {
  name: z.string().trim().min(1).max(120),
  target_app: z.object({ name: z.string().trim().min(1).max(60) }).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  format: z.string().trim().max(40).optional(),
  brief: BriefInput.optional(),
  reference_item_ids: z.array(itemId).max(20).optional(),
};

export const UpdateProjectBriefInput = {
  project_id: uuid,
  brief: BriefInput.refine((b) => Object.keys(b).length > 0, "Send at least one brief field"),
  mode: z.enum(["merge", "replace"]).optional().describe('"merge" (default) changes only the fields sent; "replace" clears the others.'),
};

export const AddProjectReferencesInput = {
  project_id: uuid,
  item_ids: z.array(itemId).max(20).optional(),
  hook_ids: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  slideshow_ids: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  use: z.enum(REFERENCE_USE_VALUES).optional().describe("Label for newly added Library items."),
};

const draftTarget = {
  project_id: uuid,
  draft_id: uuid.optional().describe("Replace this draft (same project and kind) instead of adding one. The page keeps the old version for undo."),
};

export const SaveHookDraftInput = {
  ...draftTarget,
  title: z.string().trim().max(120).optional(),
  hooks: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(300),
        angle: z.string().trim().max(80).optional(),
        reference_item_id: itemId.optional(),
      })
    )
    .min(1)
    .max(20),
};

export const SaveScriptDraftInput = {
  ...draftTarget,
  title: z.string().trim().min(1).max(120),
  format: z.string().trim().max(40).optional(),
  duration_seconds: z.number().min(1).max(600).optional(),
  sections: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        start: z.number().min(0).max(600).optional(),
        end: z.number().min(0).max(600).optional(),
        voiceover: z.string().max(1000).optional(),
        on_screen_text: z.string().max(300).optional(),
        visual: z.string().max(500).optional(),
      })
    )
    .min(1)
    .max(30),
  caption: z.string().max(2200).optional(),
  reference_item_ids: z.array(itemId).max(20).optional(),
};

export const SaveSlideshowDraftInput = {
  ...draftTarget,
  title: z.string().trim().min(1).max(120),
  platform: z.enum(["TikTok", "Instagram"]),
  slides: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(300),
        role: z.string().trim().max(40).optional(),
        note: z.string().max(500).optional(),
        bg: z.string().regex(HEX, "Use a hex colour like #3B3F52").optional(),
      })
    )
    .min(1)
    .max(20),
  caption: z.string().max(2200).optional(),
  reference_slideshow_id: z.string().trim().min(1).max(200).optional(),
};

// Draft bodies (stored in project_drafts.body, body_version 1) ---------------------

export const HookDraftBody = z.object({
  hooks: z.array(z.object({ text: z.string(), angle: z.string().optional(), referenceItemId: z.string().optional() })),
});
export const ScriptDraftBody = z.object({
  format: z.string().optional(),
  durationSeconds: z.number().optional(),
  caption: z.string().optional(),
  referenceItemIds: z.array(z.string()),
  sections: z.array(
    z.object({
      label: z.string(),
      start: z.number().optional(),
      end: z.number().optional(),
      voiceover: z.string().optional(),
      onScreenText: z.string().optional(),
      visual: z.string().optional(),
    })
  ),
});
export const SlideshowDraftBody = z.object({
  platform: z.enum(["TikTok", "Instagram"]),
  caption: z.string().optional(),
  referenceSlideshowId: z.string().optional(),
  slides: z.array(z.object({ text: z.string(), role: z.string(), note: z.string(), bg: z.string() })),
});
export type HookDraftBody = z.infer<typeof HookDraftBody>;
export type ScriptDraftBody = z.infer<typeof ScriptDraftBody>;
export type SlideshowDraftBody = z.infer<typeof SlideshowDraftBody>;
export type DraftKind = "hook" | "script" | "slideshow";

// Outputs ------------------------------------------------------------------------------

export const ItemSummary = z.object({
  id: z.string(),
  url: z.string(),
  app: z.string(),
  appSlug: z.string().nullable(),
  kind: z.enum(KINDS),
  platform: z.enum([...PLATFORMS, "Link"]),
  format: z.string(),
  duration: z.string(),
  publishedAt: z.string(),
  hook: z.string(),
  caption: z.string(),
  advertiser: z.string().optional(),
  hasBreakdown: z.boolean(),
  thumbnailUrl: z.string().optional(),
});
export type ItemSummary = z.infer<typeof ItemSummary>;

export const UnavailableItem = z.object({ id: z.string(), available: z.literal(false) });
const OwnItem = z.union([ItemSummary, UnavailableItem]);

export const ItemDetail = ItemSummary.extend({
  sourceUrl: z.string().optional(),
  breakdown: z
    .object({
      specs: z.string(),
      whyItWorks: z.object({ summary: z.string(), points: z.array(z.string()) }),
      structure: z.array(z.object({ label: z.string(), start: z.number(), end: z.number(), text: z.string() })),
      transcript: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })).optional(),
      note: z.string(),
    })
    .nullable(),
  media: z
    .union([
      z.object({
        type: z.literal("hosted"),
        video: z.object({ url: z.string(), expiresAt: z.string() }).nullable(),
        width: z.number().nullable(),
        height: z.number().nullable(),
        durationSeconds: z.number().nullable(),
      }),
      z.object({ type: z.literal("embed"), embedUrl: z.string() }),
    ])
    .optional(),
  appPatterns: z.array(z.string()),
  warnings: z.array(z.string()).optional(),
});
export type ItemDetail = z.infer<typeof ItemDetail>;

export const AppSummary = z.object({
  slug: z.string(),
  name: z.string(),
  category: z.string(),
  group: z.string(),
  blurb: z.string(),
  counts: z.object({ ads: z.number(), organic: z.number(), slideshows: z.number() }),
  following: z.boolean(),
  url: z.string(),
});

export const SlideshowSummary = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string(),
  app: z.string(),
  appSlug: z.string(),
  platform: z.string(),
  handle: z.string(),
  slideCount: z.number(),
  itemId: z.string().optional(),
});

const Page = { nextCursor: z.string().nullable(), truncated: z.boolean() };

export const SearchLibraryOutput = { items: z.array(ItemSummary), ...Page };
export const GetItemOutput = { item: ItemDetail };
export const ListAppsOutput = { apps: z.array(AppSummary), ...Page };
export const ListAppItemsOutput = {
  app: AppSummary.extend({ notes: z.object({ kind: z.string(), stores: z.array(z.string()), patterns: z.array(z.string()) }) }),
  items: z.array(ItemSummary).optional(),
  slideshows: z.array(SlideshowSummary).optional(),
  ...Page,
};
export const GetSlideshowOutput = {
  slideshow: SlideshowSummary.extend({
    slides: z.array(z.object({ index: z.number(), text: z.string(), role: z.string(), note: z.string(), bg: z.string() })),
  }),
};
export const ListSavedItemsOutput = { items: z.array(OwnItem), ...Page };
const CollectionSummary = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  shared: z.boolean(),
  itemCount: z.number(),
  updatedAt: z.string(),
  url: z.string(),
});
export const ListCollectionsOutput = { collections: z.array(CollectionSummary), ...Page };
export const GetCollectionOutput = { collection: CollectionSummary, items: z.array(OwnItem), ...Page };

export const DraftSummary = z.object({
  id: z.string(),
  kind: z.enum(["hook", "script", "slideshow"]),
  title: z.string(),
  source: z.string(),
  clientName: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  url: z.string(),
});
export type DraftSummary = z.infer<typeof DraftSummary>;

const ProjectSummary = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  format: z.string().nullable(),
  targetApp: z.string().nullable(),
  updatedAt: z.string(),
  draftCount: z.number(),
  url: z.string(),
});
export const ListProjectsOutput = { projects: z.array(ProjectSummary), ...Page };
export const GetProjectOutput = {
  project: ProjectSummary.extend({
    brief: z.object({ goal: z.string(), audience: z.string(), hookAngle: z.string(), cta: z.string(), deliverables: z.string() }),
    references: z.array(z.union([ItemSummary.extend({ use: z.string() }), UnavailableItem])),
    hooks: z.array(z.object({ id: z.string(), line: z.string(), character: z.string() }).or(UnavailableItem)),
    slideshows: z.array(z.union([SlideshowSummary, UnavailableItem])),
    drafts: z.array(DraftSummary).optional(),
  }),
};

export const SaveItemOutput = { saved: z.literal(true), itemId: z.string(), collectionId: z.string().optional(), url: z.string() };
export const CreateProjectOutput = { project: z.object({ id: z.string(), name: z.string(), url: z.string() }), skipped: z.array(z.object({ id: z.string(), reason: z.string() })) };
export const UpdateProjectBriefOutput = {
  project: z.object({
    id: z.string(),
    url: z.string(),
    brief: z.object({ goal: z.string(), audience: z.string(), hookAngle: z.string(), cta: z.string(), deliverables: z.string() }),
  }),
};
export const AddProjectReferencesOutput = {
  added: z.object({ items: z.array(z.string()), hooks: z.array(z.string()), slideshows: z.array(z.string()) }),
  skipped: z.array(z.object({ id: z.string(), reason: z.string() })),
  url: z.string(),
};
export const SaveDraftOutput = { draft: DraftSummary, replaced: z.boolean() };
