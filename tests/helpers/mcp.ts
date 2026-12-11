// Fakes for the MCP tests: a catalog built from the demo data plus a few
// edge cases, an in-memory UserStore that records every call, and a tool
// context wired to both.

import { DEMO_CATALOG } from "@/libs/catalog/demo";
import type { Catalog, CatalogProvider, SignedMedia } from "@/libs/catalog/types";
import { indexCatalog } from "@/libs/mcp/catalog-queries";
import type { QuotaClass } from "@/libs/mcp/limits";
import type { BriefInput } from "@/libs/mcp/schemas";
import type {
  AddIdsResult,
  BeginCallResult,
  BriefResult,
  CollectionRow,
  DraftRow,
  NewProject,
  ProjectList,
  ProjectRow,
  SaveDraft,
  UserStore,
} from "@/libs/mcp/store";
import { StoreError } from "@/libs/mcp/store";
import type { ToolContext } from "@/libs/mcp/tools/types";

export const SITE = "https://app.example.com";
export const USER = "11111111-1111-1111-1111-111111111111";
export const CLIENT = "22222222-2222-2222-2222-222222222222";
export const SESSION = "33333333-3333-3333-3333-333333333333";
export const PROJECT = "aaaaaaaa-0000-4000-8000-000000000001";
export const OTHER_PROJECT = "bbbbbbbb-0000-4000-8000-000000000002";
export const COLLECTION = "cccccccc-0000-4000-8000-000000000003";

/** The demo catalog plus an item with hosted media and one without a breakdown. */
export function testCatalog(): Catalog {
  const base = DEMO_CATALOG.items[0];
  return {
    ...DEMO_CATALOG,
    items: [
      ...DEMO_CATALOG.items,
      {
        ...base,
        id: "hosted-1",
        hook: "Hosted video hook",
        publishedAt: "2026-12-01",
        media: { type: "hosted", variants: ["video", "thumb"], width: 1080, height: 1920, durationSeconds: 21 },
      } as Catalog["items"][number],
      { ...base, id: "bare-1", hook: "No breakdown here", caption: "Plain caption" },
    ],
  };
}

export function testProvider(catalog: Catalog = testCatalog(), media?: (id: string) => Promise<SignedMedia | null>): CatalogProvider {
  return {
    name: "test",
    getCatalog: async () => catalog,
    getMediaUrl: media ? (id) => media(id) : async (id) => ({ url: `https://media.example.com/${id}.mp4?sig=x`, expiresAt: "2026-12-10T12:00:00Z" }),
  };
}

export function project(overrides: Partial<ProjectRow> = {}): ProjectRow {
  return {
    id: PROJECT,
    name: "Launch",
    status: "Idea",
    targetApp: { name: "Lumen", initial: "L", color: "#3F4E63" },
    brief: { goal: "Grow" },
    briefRev: 0,
    refIds: ["lumen-2am", "gone-item"],
    refUses: { "lumen-2am": "Opener" },
    hookIds: [DEMO_CATALOG.hooks[0].id],
    slideshowIds: [DEMO_CATALOG.slideshows[0].id],
    updatedAt: "2026-12-09T10:00:00Z",
    draftCount: 1,
    ...overrides,
  };
}

export interface Call {
  method: string;
  args: unknown[];
}

/** An in-memory store for one user. Every call is recorded in `calls`. */
export class FakeStore implements UserStore {
  readonly userId = USER;
  calls: Call[] = [];
  saved: string[] = ["lumen-2am", "gone-item"];
  collectionRows: CollectionRow[] = [
    { id: COLLECTION, name: "Openers", description: "", shared: true, updatedAt: "2026-12-01T00:00:00Z", itemIds: ["lumen-2am", "gone-item"] },
  ];
  projectRows: ProjectRow[] = [project()];
  draftRows: DraftRow[] = [];
  follows = new Set(["lumen"]);
  begin: Partial<BeginCallResult> = {};
  fail: Partial<Record<string, StoreError>> = {};
  brief: Record<string, string> = { goal: "Grow" };

  private record(method: string, ...args: unknown[]) {
    this.calls.push({ method, args });
    const error = this.fail[method];
    if (error) throw error;
  }

  callsTo(method: string): Call[] {
    return this.calls.filter((c) => c.method === method);
  }

  async beginCall(args: { sessionId: string; clientId: string; tool: string; classes: QuotaClass[]; dailyLimits: number[] }): Promise<BeginCallResult> {
    this.record("beginCall", args);
    return { sessionActive: true, allowed: true, deniedClass: null, used: args.classes.map(() => 1), resetsAt: new Date("2026-12-11T00:00:00Z"), ...this.begin };
  }
  async clientName(clientId: string) {
    this.record("clientName", clientId);
    return "Claude";
  }
  status: string | null = null;
  async subscriptionStatus() {
    this.record("subscriptionStatus");
    return this.status;
  }
  async savedItemIds() {
    this.record("savedItemIds");
    return [...this.saved];
  }
  async saveItem(itemId: string) {
    this.record("saveItem", itemId);
    if (!this.saved.includes(itemId)) this.saved.unshift(itemId);
  }
  async addToCollection(collectionId: string, itemId: string) {
    this.record("addToCollection", collectionId, itemId);
    return this.collectionRows.some((c) => c.id === collectionId);
  }
  async collections() {
    this.record("collections");
    return this.collectionRows;
  }
  async collection(id: string) {
    this.record("collection", id);
    return this.collectionRows.find((c) => c.id === id) ?? null;
  }
  async followedApps() {
    this.record("followedApps");
    return this.follows;
  }
  async projects() {
    this.record("projects");
    return this.projectRows;
  }
  async project(id: string) {
    this.record("project", id);
    return this.projectRows.find((p) => p.id === id) ?? null;
  }
  async createProject(p: NewProject) {
    this.record("createProject", p);
    return { id: "dddddddd-0000-4000-8000-000000000004" };
  }
  async setBriefFields(projectId: string, fields: BriefInput): Promise<BriefResult> {
    this.record("setBriefFields", projectId, fields);
    if (!this.projectRows.some((p) => p.id === projectId)) return { found: false };
    this.brief = { ...this.brief, ...(fields as Record<string, string>) };
    return { found: true, conflict: false, brief: this.brief, briefRev: 1 };
  }
  async replaceBrief(projectId: string, brief: BriefInput): Promise<BriefResult> {
    this.record("replaceBrief", projectId, brief);
    if (!this.projectRows.some((p) => p.id === projectId)) return { found: false };
    this.brief = { ...(brief as Record<string, string>) };
    return { found: true, conflict: false, brief: this.brief, briefRev: 1 };
  }
  async addToProject(projectId: string, list: ProjectList, ids: string[], use: string | null = null): Promise<AddIdsResult> {
    this.record("addToProject", projectId, list, ids, use);
    if (!this.projectRows.some((p) => p.id === projectId)) return { found: false };
    return { found: true, added: ids, skipped: [] };
  }
  async drafts(projectId: string, limit: number) {
    this.record("drafts", projectId, limit);
    return this.draftRows.filter((d) => d.projectId === projectId).slice(0, limit);
  }
  async saveDraft(d: SaveDraft): Promise<DraftRow | null> {
    this.record("saveDraft", d);
    if (d.draftId && !this.draftRows.some((r) => r.id === d.draftId && r.kind === d.kind && r.projectId === d.projectId)) return null;
    return {
      id: d.draftId ?? "eeeeeeee-0000-4000-8000-000000000005",
      projectId: d.projectId,
      kind: d.kind,
      title: d.title ?? "Kept title",
      body: d.body,
      source: "mcp",
      clientName: d.clientName,
      createdAt: "2026-12-10T09:00:00Z",
      updatedAt: "2026-12-10T09:00:00Z",
    };
  }
}

export function testContext(store: FakeStore = new FakeStore(), provider: CatalogProvider = testProvider()): ToolContext {
  let index: ReturnType<typeof indexCatalog> | null = null;
  return {
    userId: USER,
    clientId: CLIENT,
    clientName: () => store.clientName(CLIENT),
    catalog: async () => (index ??= indexCatalog(await provider.getCatalog())),
    provider,
    store,
    siteUrl: SITE,
  };
}
