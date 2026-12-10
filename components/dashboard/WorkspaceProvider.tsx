"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PostgrestError, User } from "@supabase/supabase-js";
import toast from "react-hot-toast";
import { createClient } from "@/libs/supabase/client";
import { BRIEF_CONFLICT_MESSAGE, BriefRevisions, LIST_COLUMNS, addIds, parseBriefResult, removeIds, shouldReload, updateUses } from "@/libs/dashboard/workspace-writes";
import { useCatalog } from "./CatalogContext";
import type {
  Collection,
  CollectionPatch,
  CollectionView,
  LibraryItem,
  NewCollectionOptions,
  NewProjectFields,
  Project,
  ProjectBrief,
  ProjectListField,
  ProjectPatch,
  ProjectScalarPatch,
  ProjectStatus,
  ProjectView,
  ReferenceUse,
  TargetApp,
  Workspace,
  WorkspaceUser,
} from "@/types/dashboard";

// The signed-in user's workspace: saved items, collections, projects and
// followed apps, stored in Supabase (see the workspace_user_data migration).
// Every change shows at once and is written in the background, one request at
// a time so they reach the database in order. If a write fails, the workspace
// reloads from the database so the screen never shows something unsaved.
//
// Project briefs and reference lists change through field-level RPCs, never by
// writing back whole values, so edits made elsewhere (e.g. by an assistant
// through MCP) survive. The workspace also reloads when the tab regains focus,
// so those edits show up without a manual refresh.

// Links pasted with "Add link" stay in this browser until the curated catalog
// replaces them.
const LINKS_KEY = "feectory.links.v1";
const OLD_STORAGE_KEY = "feectory.workspace.v1";

interface WorkspaceData {
  saved: string[];
  collections: Collection[];
  projects: Project[];
  following: string[];
}

const EMPTY: WorkspaceData = { saved: [], collections: [], projects: [], following: [] };

// Rows as selected in load().
interface CollectionRow {
  id: string;
  name: string;
  description: string;
  share_token: string | null;
  updated_at: string;
  collection_items: { item_id: string; added_at: string }[] | null;
}

interface ProjectRow {
  id: string;
  name: string;
  status: ProjectStatus;
  format: string | null;
  target_app: Partial<TargetApp> | null;
  brief: Project["brief"];
  ref_ids: string[];
  ref_uses: Record<string, ReferenceUse>;
  hook_ids: string[];
  slideshow_ids: string[];
  brief_rev?: number;
  updated_at: string;
  project_drafts?: { count: number }[];
}

type ProjectColumn = Exclude<keyof ProjectRow, "id" | "updated_at" | "brief_rev" | "project_drafts">;

// A write returns one Supabase response, several, or (when it stops early) one.
type WriteResult = { error: PostgrestError | null };
type WriteRun = () => PromiseLike<WriteResult | WriteResult[]>;

const WorkspaceContext = createContext<Workspace | null>(null);

// Only the fields the UI shows.
function pickUser(u: User | null | undefined): WorkspaceUser | null {
  if (!u) return null;
  const meta = u.user_metadata || {};
  return { id: u.id, email: u.email, user_metadata: { full_name: meta.full_name, name: meta.name, avatar_url: meta.avatar_url } };
}

function newId(): string {
  return crypto.randomUUID();
}

function collectionFromRow(row: CollectionRow): Collection {
  const items = [...(row.collection_items || [])].sort((a, b) => b.added_at.localeCompare(a.added_at));
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    shared: Boolean(row.share_token),
    shareToken: row.share_token,
    updatedAt: row.updated_at,
    itemIds: items.map((i) => i.item_id),
  };
}

function projectFromRow(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    format: row.format || undefined,
    targetApp: row.target_app?.name ? (row.target_app as TargetApp) : null,
    brief: row.brief,
    refIds: row.ref_ids,
    refUses: row.ref_uses,
    hookIds: row.hook_ids,
    slideshowIds: row.slideshow_ids,
    updatedAt: row.updated_at,
    draftCount: row.project_drafts?.[0]?.count ?? 0,
  };
}

// Project fields the UI patches, mapped to their columns.
const PROJECT_COLUMNS: Record<keyof ProjectPatch, ProjectColumn> = {
  name: "name",
  status: "status",
  format: "format",
  targetApp: "target_app",
  brief: "brief",
  refIds: "ref_ids",
  refUses: "ref_uses",
  hookIds: "hook_ids",
  slideshowIds: "slideshow_ids",
};

function projectColumns(patch: ProjectPatch): Partial<Record<ProjectColumn, unknown>> {
  const row: Partial<Record<ProjectColumn, unknown>> = {};
  for (const [key, column] of Object.entries(PROJECT_COLUMNS) as [keyof ProjectPatch, ProjectColumn][]) {
    if (patch[key] !== undefined) row[column] = patch[key] ?? (key === "targetApp" ? {} : null);
  }
  return row;
}

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: number | string): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// "Today", "Yesterday" or "Nov 21".
function relativeDay(iso: string | null | undefined): string {
  if (!iso) return "Today";
  const days = Math.round((startOfDay(Date.now()) - startOfDay(iso)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function readLinks(): LibraryItem[] {
  try {
    window.localStorage.removeItem(OLD_STORAGE_KEY);
    const raw = window.localStorage.getItem(LINKS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const catalog = useCatalog();
  const supabase = useMemo(() => createClient(), []);
  const [data, setData] = useState<WorkspaceData>(EMPTY);
  const [addedItems, setAddedItems] = useState<LibraryItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Writes queued but not finished; reloads wait for zero. A Promise's state
  // can't be inspected, so this is counted separately.
  const pendingWrites = useRef(0);
  // Bumped when a write is queued, so a reload that started before it is dropped.
  const writeSeq = useRef(0);
  const lastLoad = useRef(0);
  const briefRevs = useRef(new BriefRevisions());
  const userId = user?.id;

  // The middleware has already verified the user for this request, so the
  // session in the auth cookie is enough here; this keeps pages static.
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setUser(pickUser(session?.user)));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        window.location.assign("/signin");
        return;
      }
      if (session?.user) setUser((current) => (current?.id === session.user.id && current?.email === session.user.email && current?.user_metadata?.full_name === session.user.user_metadata?.full_name ? current : pickUser(session.user)));
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  // `background` reloads (on focus) are dropped when a write happened meanwhile.
  const load = useCallback(async ({ background = false }: { background?: boolean } = {}) => {
    const seq = writeSeq.current;
    lastLoad.current = Date.now();
    const [saved, collections, projects, follows] = await Promise.all([
      supabase.from("saved_items").select("item_id, saved_at").order("saved_at", { ascending: false }),
      supabase.from("collections").select("id, name, description, share_token, updated_at, collection_items (item_id, added_at)").order("updated_at", { ascending: false }),
      supabase.from("projects").select("*, project_drafts(count)").order("updated_at", { ascending: false }),
      supabase.from("app_follows").select("app_slug").order("followed_at"),
    ]);
    const error = saved.error || collections.error || projects.error || follows.error;
    if (error) throw error;
    if (background && (pendingWrites.current > 0 || writeSeq.current !== seq)) return;
    briefRevs.current.reset((projects.data as ProjectRow[]).map((p) => [p.id, p.brief_rev ?? 0]));
    setData({
      saved: (saved.data as { item_id: string }[]).map((r) => r.item_id),
      collections: (collections.data as CollectionRow[]).map(collectionFromRow),
      projects: (projects.data as ProjectRow[]).map(projectFromRow),
      following: (follows.data as { app_slug: string }[]).map((r) => r.app_slug),
    });
  }, [supabase]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setAddedItems(readLinks());
    load()
      .catch(() => {
        if (!cancelled) toast.error("Could not load your workspace. Refresh to try again.");
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, load]);

  // Run one write after the ones before it. On failure, tell the user and
  // reload so local state matches the database again.
  const write = useCallback(
    (run: WriteRun) => {
      pendingWrites.current += 1;
      writeSeq.current += 1;
      queue.current = queue.current
        .then(async () => {
          const results = ([] as WriteResult[]).concat(await run());
          const failed = results.find((r) => r?.error);
          if (failed) throw failed.error;
        })
        .catch((error) => {
          console.error("Workspace write failed", error);
          toast.error("Could not save your change");
          return load().catch(() => {});
        })
        .finally(() => {
          pendingWrites.current -= 1;
        });
    },
    [load]
  );

  // Pick up changes made elsewhere (another tab, or an assistant through MCP)
  // when the person comes back to this tab.
  useEffect(() => {
    if (!userId || !hydrated) return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (!shouldReload({ now: Date.now(), lastLoad: lastLoad.current, pendingWrites: pendingWrites.current })) return;
      load({ background: true }).catch(() => {});
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, hydrated, load]);

  // Links pasted with "Add link".
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(LINKS_KEY, JSON.stringify(addedItems));
    } catch {
      // Ignore quota or blocked storage.
    }
  }, [addedItems, hydrated]);

  const items = useMemo(() => [...addedItems, ...catalog.items], [addedItems, catalog.items]);
  const itemById = useMemo<Record<string, LibraryItem>>(() => Object.fromEntries(items.map((i) => [i.id, i])), [items]);
  const savedSet = useMemo(() => new Set(data.saved), [data.saved]);
  const followingSet = useMemo(() => new Set(data.following), [data.following]);

  const owner = (user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "?").charAt(0).toUpperCase();

  // Display fields the screens expect.
  const collections = useMemo<CollectionView[]>(() => data.collections.map((c) => ({ ...c, updated: `Updated ${relativeDay(c.updatedAt).replace(/^(Today|Yesterday)$/, (w) => w.toLowerCase())}` })), [data.collections]);
  const projects = useMemo<ProjectView[]>(() => data.projects.map((p) => ({ ...p, targetApp: p.targetApp || { name: "Your app", initial: "Y", color: "#5B5BD6", placeholder: true }, updated: relativeDay(p.updatedAt), owner })), [data.projects, owner]);

  const isSaved = useCallback((id: string) => savedSet.has(id), [savedSet]);

  const toggleSaved = useCallback(
    (itemId: string) => {
      const wasSaved = savedSet.has(itemId);
      setData((d) => ({ ...d, saved: wasSaved ? d.saved.filter((x) => x !== itemId) : [itemId, ...d.saved] }));
      write(() =>
        wasSaved
          ? supabase.from("saved_items").delete().eq("item_id", itemId)
          : supabase.from("saved_items").upsert({ item_id: itemId }, { onConflict: "user_id,item_id", ignoreDuplicates: true })
      );
    },
    [savedSet, supabase, write]
  );

  const saveItemRow = useCallback((itemId: string) => supabase.from("saved_items").upsert({ item_id: itemId }, { onConflict: "user_id,item_id", ignoreDuplicates: true }), [supabase]);

  const setInCollection = useCallback(
    (collectionId: string, itemId: string, inside: boolean) => {
      const now = new Date().toISOString();
      setData((d) => ({
        ...d,
        saved: inside && !d.saved.includes(itemId) ? [itemId, ...d.saved] : d.saved,
        collections: d.collections.map((c) => {
          if (c.id !== collectionId) return c;
          const has = c.itemIds.includes(itemId);
          if (inside === has) return c;
          return { ...c, updatedAt: now, itemIds: inside ? [itemId, ...c.itemIds] : c.itemIds.filter((x) => x !== itemId) };
        }),
      }));
      write(() =>
        inside
          ? Promise.all([saveItemRow(itemId), supabase.from("collection_items").upsert({ collection_id: collectionId, item_id: itemId }, { onConflict: "collection_id,item_id", ignoreDuplicates: true })])
          : supabase.from("collection_items").delete().eq("collection_id", collectionId).eq("item_id", itemId)
      );
    },
    [saveItemRow, supabase, write]
  );

  const createCollection = useCallback(
    (name: string, { itemId, shared = false, description = "" }: NewCollectionOptions = {}) => {
      const id = newId();
      const shareToken = shared ? newId() : null;
      const row = { id, name: name.trim() || "Untitled collection", description, share_token: shareToken };
      setData((d) => ({
        ...d,
        saved: itemId && !d.saved.includes(itemId) ? [itemId, ...d.saved] : d.saved,
        collections: [{ id, name: row.name, description, shared, shareToken, updatedAt: new Date().toISOString(), itemIds: itemId ? [itemId] : [] }, ...d.collections],
      }));
      write(async () => {
        const created = await supabase.from("collections").insert(row);
        if (created.error || !itemId) return created;
        return Promise.all([saveItemRow(itemId), supabase.from("collection_items").insert({ collection_id: id, item_id: itemId })]);
      });
      return id;
    },
    [saveItemRow, supabase, write]
  );

  const updateCollection = useCallback(
    (id: string, patch: CollectionPatch) => {
      const row: { name?: string; description?: string; share_token?: string | null } = {};
      if (patch.name !== undefined) row.name = patch.name.trim() || "Untitled collection";
      if (patch.description !== undefined) row.description = patch.description;
      if (patch.shared !== undefined) row.share_token = patch.shared ? newId() : null;
      if (Object.keys(row).length === 0) return;
      const { share_token, ...fields } = row;
      const local: Partial<Collection> = { ...fields, ...(share_token !== undefined && { shared: Boolean(share_token), shareToken: share_token }) };
      setData((d) => ({ ...d, collections: d.collections.map((c) => (c.id === id ? { ...c, ...local, updatedAt: new Date().toISOString() } : c)) }));
      write(() => supabase.from("collections").update(row).eq("id", id));
    },
    [supabase, write]
  );

  const deleteCollection = useCallback(
    (id: string) => {
      setData((d) => ({ ...d, collections: d.collections.filter((c) => c.id !== id) }));
      write(() => supabase.from("collections").delete().eq("id", id));
    },
    [supabase, write]
  );

  const createProject = useCallback(
    (fields: NewProjectFields) => {
      const id = newId();
      const project: Omit<Project, "id" | "updatedAt"> = {
        name: fields.name?.trim() || "Untitled project",
        status: fields.status || "Idea",
        targetApp: fields.targetApp || null,
        refIds: fields.refIds || [],
        brief: {},
        refUses: {},
        hookIds: [],
        slideshowIds: [],
        ...fields.extra,
      };
      setData((d) => ({ ...d, projects: [{ id, ...project, updatedAt: new Date().toISOString() }, ...d.projects] }));
      write(() => supabase.from("projects").insert({ id, ...projectColumns(project) }));
      return id;
    },
    [supabase, write]
  );

  const updateProject = useCallback(
    (id: string, patch: ProjectScalarPatch) => {
      const row = projectColumns(patch);
      if (Object.keys(row).length === 0) return;
      setData((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)) }));
      write(() => supabase.from("projects").update(row).eq("id", id));
    },
    [supabase, write]
  );

  const patchProject = useCallback((id: string, change: (p: Project) => Partial<Project>) => {
    setData((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, ...change(p), updatedAt: new Date().toISOString() } : p)) }));
  }, []);

  const saveBriefField = useCallback(
    (id: string, key: keyof ProjectBrief, text: string) => {
      patchProject(id, (p) => ({ brief: { ...p.brief, [key]: text } }));
      const expected = briefRevs.current.claim(id);
      write(async () => {
        const res = await supabase.rpc("project_set_brief_fields", { p_project: id, p_fields: { [key]: text }, p_expected_rev: expected });
        if (res.error) return res;
        const result = parseBriefResult(res.data);
        if (!result.found) return { error: { message: "Project not found" } as PostgrestError };
        if (result.conflict) {
          briefRevs.current.set(id, result.briefRev);
          // Someone else changed the brief: show theirs, and offer this edit back.
          setData((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, brief: result.brief } : p)) }));
          toast(
            (t) => (
              <span className="flex flex-col gap-2 text-sm">
                {BRIEF_CONFLICT_MESSAGE}
                <button
                  type="button"
                  className="self-start font-medium text-fc-accent hover:text-fc-accent-hover"
                  onClick={() => {
                    toast.dismiss(t.id);
                    saveBriefFieldRef.current?.(id, key, text);
                  }}
                >
                  Restore my edit
                </button>
              </span>
            ),
            { duration: 12_000 }
          );
        } else {
          briefRevs.current.set(id, Math.max(briefRevs.current.get(id), result.briefRev));
        }
        return { error: null };
      });
    },
    [patchProject, supabase, write]
  );
  const saveBriefFieldRef = useRef(saveBriefField);
  saveBriefFieldRef.current = saveBriefField;

  const addToProject = useCallback(
    (id: string, field: ProjectListField, ids: string[], { prepend = false, use }: { prepend?: boolean; use?: ReferenceUse } = {}) => {
      patchProject(id, (p) => {
        const { next, added } = addIds(p[field], ids, prepend);
        return { [field]: next, ...(field === "refIds" && use && { refUses: updateUses(p.refUses, { added, use }) }) };
      });
      write(() => supabase.rpc("project_add_ids", { p_project: id, p_field: LIST_COLUMNS[field], p_ids: ids, p_prepend: prepend, p_use: field === "refIds" ? use ?? null : null }));
    },
    [patchProject, supabase, write]
  );

  const removeFromProject = useCallback(
    (id: string, field: ProjectListField, ids: string[]) => {
      patchProject(id, (p) => ({ [field]: removeIds(p[field], ids), ...(field === "refIds" && { refUses: updateUses(p.refUses, { removed: ids }) }) }));
      write(() => supabase.rpc("project_remove_ids", { p_project: id, p_field: LIST_COLUMNS[field], p_ids: ids }));
    },
    [patchProject, supabase, write]
  );

  const setReferenceUse = useCallback(
    (id: string, itemId: string, use: ReferenceUse | "") => {
      patchProject(id, (p) => ({ refUses: { ...p.refUses, [itemId]: use } }));
      write(() => supabase.rpc("project_set_ref_use", { p_project: id, p_item_id: itemId, p_use: use }));
    },
    [patchProject, supabase, write]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setData((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }));
      write(() => supabase.from("projects").delete().eq("id", id));
    },
    [supabase, write]
  );

  const isFollowing = useCallback((slug: string) => followingSet.has(slug), [followingSet]);

  const toggleFollow = useCallback(
    (slug: string) => {
      const was = followingSet.has(slug);
      setData((d) => ({ ...d, following: was ? d.following.filter((x) => x !== slug) : [...d.following, slug] }));
      write(() =>
        was
          ? supabase.from("app_follows").delete().eq("app_slug", slug)
          : supabase.from("app_follows").upsert({ app_slug: slug }, { onConflict: "user_id,app_slug", ignoreDuplicates: true })
      );
    },
    [followingSet, supabase, write]
  );

  // "Add link": queue a pasted ad/post URL. Import itself is not wired yet.
  const addLink = useCallback((url: string) => {
    const host = (() => {
      try {
        return new URL(url).hostname.replace(/^www\./, "");
      } catch {
        return "";
      }
    })();
    const platform: LibraryItem["platform"] = /tiktok/.test(host) ? "TikTok" : /instagram/.test(host) ? "Instagram" : /youtu/.test(host) ? "YouTube" : /facebook|fb\.|meta/.test(host) ? "Meta" : "Link";
    const id = `link-${Date.now().toString(36)}`;
    const today = new Date();
    setAddedItems((list) => [
      {
        id,
        appSlug: null,
        app: host || "New link",
        initial: (host || "N").charAt(0).toUpperCase(),
        appColor: "#5B5BD6",
        kind: "Ad",
        bg: "#3B3F52",
        platform,
        format: "Pending import",
        duration: "–",
        publishedAt: today.toISOString().slice(0, 10),
        date: today.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        hook: url,
        caption: "Import queued",
        sourceUrl: url,
        pending: true,
      },
      ...list,
    ]);
    return id;
  }, []);

  const value = useMemo<Workspace>(
    () => ({
      user,
      hydrated,
      items,
      itemById,
      getItem: (id: string) => itemById[id] || null,
      isSaved,
      toggleSaved,
      collections,
      getCollection: (id: string) => collections.find((c) => c.id === id) || null,
      setInCollection,
      createCollection,
      updateCollection,
      deleteCollection,
      projects,
      getProject: (id: string) => projects.find((p) => p.id === id) || null,
      createProject,
      updateProject,
      saveBriefField,
      addToProject,
      removeFromProject,
      setReferenceUse,
      deleteProject,
      isFollowing,
      toggleFollow,
      addLink,
    }),
    [user, hydrated, items, itemById, isSaved, toggleSaved, collections, projects, setInCollection, createCollection, updateCollection, deleteCollection, createProject, updateProject, saveBriefField, addToProject, removeFromProject, setReferenceUse, deleteProject, isFollowing, toggleFollow, addLink]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Workspace {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return ctx;
}
