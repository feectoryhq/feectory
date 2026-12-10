"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { DRAFT_COLUMNS, draftFromRow, type DraftDbRow, type ProjectDraft } from "@/libs/dashboard/drafts";
import { shouldReload } from "@/libs/dashboard/workspace-writes";
import { createClient } from "@/libs/supabase/client";

// One project's drafts, read with the browser session when the project page
// opens. Like WorkspaceProvider, it reloads when the tab regains focus (at
// most every 15 s, never while a change is being saved), so drafts an
// assistant saves meanwhile appear without a refresh.
export function useProjectDrafts(projectId: string) {
  const supabase = useMemo(() => createClient(), []);
  const [drafts, setDrafts] = useState<ProjectDraft[]>([]);
  const [loaded, setLoaded] = useState(false);
  const pending = useRef(0);
  const lastLoad = useRef(0);
  const writeSeq = useRef(0);

  const load = useCallback(
    async (background = false) => {
      const seq = writeSeq.current;
      lastLoad.current = Date.now();
      const { data, error } = await supabase
        .from("project_drafts")
        .select(DRAFT_COLUMNS)
        .eq("project_id", projectId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      if (background && (pending.current > 0 || writeSeq.current !== seq)) return;
      setDrafts((data as DraftDbRow[]).map(draftFromRow));
    },
    [projectId, supabase]
  );

  useEffect(() => {
    let cancelled = false;
    load()
      .catch(() => !cancelled && toast.error("Could not load this project's drafts."))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (!shouldReload({ now: Date.now(), lastLoad: lastLoad.current, pendingWrites: pending.current })) return;
      load(true).catch(() => {});
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  // Optimistic change, then the request; on failure, reload what's saved.
  const write = useCallback(
    async (optimistic: (list: ProjectDraft[]) => ProjectDraft[], run: () => PromiseLike<{ error: unknown }>, failure: string) => {
      pending.current += 1;
      writeSeq.current += 1;
      setDrafts(optimistic);
      try {
        const { error } = await run();
        if (error) throw error;
      } catch (error) {
        console.error("Draft change failed", error);
        toast.error(failure);
        await load().catch(() => {});
      } finally {
        pending.current -= 1;
      }
    },
    [load]
  );

  const rename = useCallback(
    (id: string, title: string) =>
      write(
        (list) => list.map((d) => (d.id === id ? { ...d, title } : d)),
        () => supabase.from("project_drafts").update({ title }).eq("id", id),
        "Could not rename the draft"
      ),
    [supabase, write]
  );

  const remove = useCallback(
    (id: string) =>
      write(
        (list) => list.filter((d) => d.id !== id),
        () => supabase.from("project_drafts").delete().eq("id", id),
        "Could not delete the draft"
      ),
    [supabase, write]
  );

  // Swaps the body with the one before the last replacement; calling it again redoes.
  const undo = useCallback(
    async (id: string) => {
      pending.current += 1;
      writeSeq.current += 1;
      try {
        const { data, error } = await supabase.rpc("project_draft_undo", { p_draft: id });
        if (error) throw error;
        const row = data as DraftDbRow | null;
        if (!row?.id) throw new Error("Nothing to undo");
        setDrafts((list) => list.map((d) => (d.id === id ? { ...d, body: draftFromRow(row).body, updatedAt: row.updated_at } : d)));
        return true;
      } catch (error) {
        console.error("Draft undo failed", error);
        toast.error("Could not undo that change");
        await load().catch(() => {});
        return false;
      } finally {
        pending.current -= 1;
      }
    },
    [load, supabase]
  );

  return { drafts, loaded, rename, remove, undo };
}
