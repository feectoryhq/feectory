// The MCP server's access to user data. It runs with the Supabase service
// role, so RLS doesn't apply: every query here is bound to the verified user
// (`user_id = userId`), and every insert sets `user_id` explicitly because
// the column default (auth.uid()) is null under the service role. The client
// itself comes from service-role.ts, the only module that reads the key.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Project, ProjectStatus, TargetApp } from "@/types/dashboard";
import type { QuotaClass } from "./limits";
import { MAX_OWN_DEPTH, type BriefInput, type DraftKind } from "./schemas";

export interface BeginCallResult {
  sessionActive: boolean;
  allowed: boolean;
  deniedClass: QuotaClass | null;
  used: number[] | null;
  resetsAt: Date;
}

export interface CollectionRow {
  id: string;
  name: string;
  description: string;
  shared: boolean;
  updatedAt: string;
  /** Newest first. */
  itemIds: string[];
}

export interface ProjectRow extends Project {
  briefRev: number;
  draftCount: number;
}

export interface DraftRow {
  id: string;
  projectId: string;
  kind: DraftKind;
  title: string;
  body: Record<string, unknown>;
  source: string;
  clientName: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BriefResult = { found: false } | { found: true; conflict: boolean; brief: Record<string, string>; briefRev: number };
export type AddIdsResult = { found: false } | { found: true; added: string[]; skipped: string[] };
export type ProjectList = "ref_ids" | "hook_ids" | "slideshow_ids";

export interface NewProject {
  name: string;
  status: ProjectStatus;
  format: string | null;
  targetApp: TargetApp | null;
  brief: BriefInput;
  refIds: string[];
}

export interface SaveDraft {
  projectId: string;
  kind: DraftKind;
  title: string | null;
  body: Record<string, unknown>;
  draftId: string | null;
  clientId: string;
  clientName: string | null;
}

/** Everything the MCP tools may read or change, for one user. */
export interface UserStore {
  readonly userId: string;
  beginCall(args: { sessionId: string; clientId: string; tool: string; classes: QuotaClass[]; dailyLimits: number[] }): Promise<BeginCallResult>;
  clientName(clientId: string): Promise<string | null>;
  /** The user's Stripe subscription status, or null without one. Throws when it can't be read. */
  subscriptionStatus(): Promise<string | null>;
  savedItemIds(): Promise<string[]>;
  saveItem(itemId: string): Promise<void>;
  /** False when the collection isn't this user's. */
  addToCollection(collectionId: string, itemId: string): Promise<boolean>;
  collections(): Promise<CollectionRow[]>;
  collection(id: string): Promise<CollectionRow | null>;
  followedApps(): Promise<Set<string>>;
  projects(): Promise<ProjectRow[]>;
  project(id: string): Promise<ProjectRow | null>;
  createProject(project: NewProject): Promise<{ id: string }>;
  setBriefFields(projectId: string, fields: BriefInput): Promise<BriefResult>;
  replaceBrief(projectId: string, brief: BriefInput): Promise<BriefResult>;
  addToProject(projectId: string, list: ProjectList, ids: string[], use?: string | null): Promise<AddIdsResult>;
  drafts(projectId: string, limit: number): Promise<DraftRow[]>;
  /** Null when `draftId` doesn't match a draft of this kind in this project. */
  saveDraft(draft: SaveDraft): Promise<DraftRow | null>;
}

/** A failed database call. The message is for logs, never for the model. */
export class StoreError extends Error {
  constructor(
    message: string,
    readonly code?: string
  ) {
    super(message);
    this.name = "StoreError";
  }
}

interface PgResult<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

function must<T>(result: PgResult<T>, what: string): T {
  if (result.error) throw new StoreError(`${what}: ${result.error.message}`, result.error.code);
  return result.data as T;
}

interface ProjectDbRow {
  id: string;
  name: string;
  status: ProjectStatus;
  format: string | null;
  target_app: Partial<TargetApp> | null;
  brief: Project["brief"];
  brief_rev: number;
  ref_ids: string[];
  ref_uses: Project["refUses"];
  hook_ids: string[];
  slideshow_ids: string[];
  updated_at: string;
  project_drafts?: { count: number }[];
}

const PROJECT_COLUMNS = "id, name, status, format, target_app, brief, brief_rev, ref_ids, ref_uses, hook_ids, slideshow_ids, updated_at, project_drafts(count)";

function projectFromRow(row: ProjectDbRow): ProjectRow {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    format: row.format || undefined,
    targetApp: row.target_app?.name ? (row.target_app as TargetApp) : null,
    brief: row.brief || {},
    briefRev: row.brief_rev ?? 0,
    refIds: row.ref_ids || [],
    refUses: row.ref_uses || {},
    hookIds: row.hook_ids || [],
    slideshowIds: row.slideshow_ids || [],
    updatedAt: row.updated_at,
    draftCount: row.project_drafts?.[0]?.count ?? 0,
  };
}

interface DraftDbRow {
  id: string | null;
  project_id: string;
  kind: DraftKind;
  title: string;
  body: Record<string, unknown>;
  source: string;
  client_name: string | null;
  created_at: string;
  updated_at: string;
}

const DRAFT_COLUMNS = "id, project_id, kind, title, body, source, client_name, created_at, updated_at";

function draftFromRow(row: DraftDbRow): DraftRow {
  return {
    id: row.id as string,
    projectId: row.project_id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    source: row.source,
    clientName: row.client_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function briefResult(data: Record<string, unknown> | null): BriefResult {
  if (!data || data.found !== true) return { found: false };
  return { found: true, conflict: data.conflict === true, brief: (data.brief as Record<string, string>) || {}, briefRev: Number(data.brief_rev) };
}

// OAuth client names change rarely; keep them for this isolate's lifetime.
const clientNames = new Map<string, string | null>();

export class SupabaseUserStore implements UserStore {
  constructor(
    private db: SupabaseClient,
    readonly userId: string
  ) {}

  async beginCall({ sessionId, clientId, tool, classes, dailyLimits }: Parameters<UserStore["beginCall"]>[0]): Promise<BeginCallResult> {
    const rows = must(
      await this.db.rpc("mcp_begin_call", {
        p_user: this.userId,
        p_session: sessionId,
        p_client: clientId,
        p_tool: tool,
        p_classes: classes,
        p_daily_limits: dailyLimits,
      }),
      "mcp_begin_call"
    ) as { session_active: boolean; allowed: boolean; denied_class: QuotaClass | null; used: number[] | null; resets_at: string }[];
    const row = rows[0];
    if (!row) throw new StoreError("mcp_begin_call returned nothing");
    return { sessionActive: row.session_active, allowed: row.allowed, deniedClass: row.denied_class, used: row.used, resetsAt: new Date(row.resets_at) };
  }

  async clientName(clientId: string): Promise<string | null> {
    if (clientNames.has(clientId)) return clientNames.get(clientId) ?? null;
    try {
      const { data, error } = await this.db.auth.admin.oauth.getClient(clientId);
      const name = error ? null : data?.client_name?.slice(0, 120) || null;
      clientNames.set(clientId, name);
      return name;
    } catch {
      return null;
    }
  }

  async subscriptionStatus(): Promise<string | null> {
    const row = must(
      await this.db.from("subscriptions").select("status").eq("user_id", this.userId).maybeSingle(),
      "subscription"
    ) as { status: string } | null;
    return row?.status ?? null;
  }

  async savedItemIds(): Promise<string[]> {
    const rows = must(
      await this.db.from("saved_items").select("item_id").eq("user_id", this.userId).order("saved_at", { ascending: false }).limit(MAX_OWN_DEPTH),
      "saved_items"
    ) as { item_id: string }[];
    return rows.map((r) => r.item_id);
  }

  async saveItem(itemId: string): Promise<void> {
    must(
      await this.db.from("saved_items").upsert({ user_id: this.userId, item_id: itemId }, { onConflict: "user_id,item_id", ignoreDuplicates: true }),
      "save item"
    );
  }

  async addToCollection(collectionId: string, itemId: string): Promise<boolean> {
    const found = must(
      await this.db.from("collections").select("id").eq("user_id", this.userId).eq("id", collectionId).maybeSingle(),
      "collection"
    );
    if (!found) return false;
    must(
      await this.db
        .from("collection_items")
        .upsert({ user_id: this.userId, collection_id: collectionId, item_id: itemId }, { onConflict: "collection_id,item_id", ignoreDuplicates: true }),
      "add to collection"
    );
    return true;
  }

  async collections(): Promise<CollectionRow[]> {
    const rows = must(
      await this.db
        .from("collections")
        .select("id, name, description, share_token, updated_at, collection_items(item_id, added_at)")
        .eq("user_id", this.userId)
        .order("updated_at", { ascending: false })
        .limit(MAX_OWN_DEPTH),
      "collections"
    ) as { id: string; name: string; description: string; share_token: string | null; updated_at: string; collection_items: { item_id: string; added_at: string }[] | null }[];
    // Share tokens are read only to say whether a collection is shared; they never leave this module.
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      shared: Boolean(r.share_token),
      updatedAt: r.updated_at,
      itemIds: [...(r.collection_items || [])].sort((a, b) => b.added_at.localeCompare(a.added_at)).map((i) => i.item_id),
    }));
  }

  async collection(id: string): Promise<CollectionRow | null> {
    return (await this.collections()).find((c) => c.id === id) ?? null;
  }

  async followedApps(): Promise<Set<string>> {
    const rows = must(await this.db.from("app_follows").select("app_slug").eq("user_id", this.userId), "app_follows") as { app_slug: string }[];
    return new Set(rows.map((r) => r.app_slug));
  }

  async projects(): Promise<ProjectRow[]> {
    const rows = must(
      await this.db.from("projects").select(PROJECT_COLUMNS).eq("user_id", this.userId).order("updated_at", { ascending: false }).limit(MAX_OWN_DEPTH),
      "projects"
    ) as ProjectDbRow[];
    return rows.map(projectFromRow);
  }

  async project(id: string): Promise<ProjectRow | null> {
    const row = must(
      await this.db.from("projects").select(PROJECT_COLUMNS).eq("user_id", this.userId).eq("id", id).maybeSingle(),
      "project"
    ) as ProjectDbRow | null;
    return row ? projectFromRow(row) : null;
  }

  async createProject(p: NewProject): Promise<{ id: string }> {
    const row = must(
      await this.db
        .from("projects")
        .insert({
          user_id: this.userId,
          name: p.name,
          status: p.status,
          format: p.format,
          target_app: p.targetApp ?? {},
          brief: p.brief,
          ref_ids: p.refIds,
        })
        .select("id")
        .single(),
      "create project"
    ) as { id: string };
    return { id: row.id };
  }

  async setBriefFields(projectId: string, fields: BriefInput): Promise<BriefResult> {
    const data = must(
      await this.db.rpc("_project_set_brief_fields_for", { p_user: this.userId, p_project: projectId, p_fields: fields }),
      "set brief fields"
    );
    return briefResult(data as Record<string, unknown>);
  }

  async replaceBrief(projectId: string, brief: BriefInput): Promise<BriefResult> {
    const data = must(await this.db.rpc("_project_replace_brief_for", { p_user: this.userId, p_project: projectId, p_brief: brief }), "replace brief");
    return briefResult(data as Record<string, unknown>);
  }

  async addToProject(projectId: string, list: ProjectList, ids: string[], use: string | null = null): Promise<AddIdsResult> {
    const data = must(
      await this.db.rpc("_project_add_ids_for", { p_user: this.userId, p_project: projectId, p_field: list, p_ids: ids, p_prepend: false, p_use: use }),
      "add to project"
    ) as { found: boolean; added?: string[]; skipped?: string[] } | null;
    if (!data?.found) return { found: false };
    return { found: true, added: data.added || [], skipped: data.skipped || [] };
  }

  async drafts(projectId: string, limit: number): Promise<DraftRow[]> {
    const rows = must(
      await this.db
        .from("project_drafts")
        .select(DRAFT_COLUMNS)
        .eq("user_id", this.userId)
        .eq("project_id", projectId)
        .order("created_at", { ascending: false })
        .limit(limit),
      "drafts"
    ) as DraftDbRow[];
    return rows.map(draftFromRow);
  }

  async saveDraft(d: SaveDraft): Promise<DraftRow | null> {
    const row = must(
      await this.db.rpc("_project_draft_save_for", {
        p_user: this.userId,
        p_project: d.projectId,
        p_kind: d.kind,
        p_title: d.title,
        p_body: d.body,
        p_draft: d.draftId,
        p_client_id: d.clientId,
        p_client_name: d.clientName,
      }),
      "save draft"
    ) as DraftDbRow | null;
    // A composite-typed result with no matching row comes back with null fields.
    return row && row.id ? draftFromRow(row) : null;
  }
}
