import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { StoreError, SupabaseUserStore } from "@/libs/mcp/store";
import { PROJECT, USER } from "../../helpers/mcp";

interface Op {
  table?: string;
  rpc?: string;
  steps: [string, ...unknown[]][];
}

/** A Supabase client stand-in that records every query and answers with `reply`. */
function fakeDb(reply: (op: Op) => unknown = () => []) {
  const ops: Op[] = [];
  const builder = (op: Op) => {
    const result = () => Promise.resolve({ data: reply(op), error: null });
    const proxy: unknown = new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === "then") return (resolve: (v: unknown) => void, reject: (e: unknown) => void) => result().then(resolve, reject);
          return (...args: unknown[]) => {
            op.steps.push([prop, ...args]);
            return proxy;
          };
        },
      }
    );
    return proxy;
  };
  const db = {
    from(table: string) {
      const op: Op = { table, steps: [] };
      ops.push(op);
      return builder(op);
    },
    rpc(name: string, args: unknown) {
      const op: Op = { rpc: name, steps: [["args", args]] };
      ops.push(op);
      return Promise.resolve({ data: reply(op), error: null });
    },
  };
  return { db: db as unknown as SupabaseClient, ops };
}

const filtersByUser = (op: Op) => op.steps.some(([m, col, val]) => m === "eq" && col === "user_id" && val === USER);

test("every table query is filtered to the store's user", async () => {
  const { db, ops } = fakeDb((op) => (op.steps.some(([m]) => m === "maybeSingle") ? null : []));
  const store = new SupabaseUserStore(db, USER);
  await store.savedItemIds();
  await store.collections();
  await store.collection("c1");
  await store.followedApps();
  await store.projects();
  await store.project(PROJECT);
  await store.drafts(PROJECT, 20);
  await store.addToCollection("c1", "item");
  const reads = ops.filter((o) => o.table);
  assert.ok(reads.length >= 8);
  for (const op of reads) assert.ok(filtersByUser(op), `${op.table} is filtered by user_id`);
});

test("every insert and upsert sets user_id explicitly", async () => {
  const { db, ops } = fakeDb((op) => (op.table === "collections" ? { id: "c1" } : op.table === "projects" ? { id: PROJECT } : null));
  const store = new SupabaseUserStore(db, USER);
  await store.saveItem("item-1");
  await store.addToCollection("c1", "item-1");
  await store.createProject({ name: "P", status: "Idea", format: null, targetApp: null, brief: {}, refIds: [] });
  const writes = ops.flatMap((o) => o.steps.filter(([m]) => m === "insert" || m === "upsert").map(([, row]) => row as { user_id?: string }));
  assert.equal(writes.length, 3);
  for (const row of writes) assert.equal(row.user_id, USER);
});

test("project changes go through the _for RPCs with the user, never whole-column updates", async () => {
  const { db, ops } = fakeDb((op) => (op.rpc === "_project_draft_save_for" ? null : { found: true, conflict: false, brief: { goal: "x" }, brief_rev: 2, added: [], skipped: [] }));
  const store = new SupabaseUserStore(db, USER);
  assert.deepEqual(await store.setBriefFields(PROJECT, { goal: "x" }), { found: true, conflict: false, brief: { goal: "x" }, briefRev: 2 });
  await store.replaceBrief(PROJECT, { goal: "x" });
  await store.addToProject(PROJECT, "ref_ids", ["a"], "Tone");
  assert.equal(await store.saveDraft({ projectId: PROJECT, kind: "hook", title: null, body: {}, draftId: null, clientId: "c", clientName: null }), null);
  assert.deepEqual(ops.map((o) => o.rpc), ["_project_set_brief_fields_for", "_project_replace_brief_for", "_project_add_ids_for", "_project_draft_save_for"]);
  for (const op of ops) assert.equal((op.steps[0][1] as { p_user: string }).p_user, USER);
  assert.ok(!ops.some((o) => o.steps.some(([m]) => m === "update")));
});

test("the quota call passes every class at once", async () => {
  const { db, ops } = fakeDb(() => [{ session_active: true, allowed: false, denied_class: "media", used: [3, 100], resets_at: "2026-12-11T00:00:00Z" }]);
  const store = new SupabaseUserStore(db, USER);
  const result = await store.beginCall({ sessionId: "s", clientId: "c", tool: "get_item", classes: ["detail", "media"], dailyLimits: [300, 100] });
  assert.deepEqual(ops[0].steps[0][1], { p_user: USER, p_session: "s", p_client: "c", p_tool: "get_item", p_classes: ["detail", "media"], p_daily_limits: [300, 100] });
  assert.equal(result.deniedClass, "media");
  assert.equal(result.resetsAt.toISOString(), "2026-12-11T00:00:00.000Z");
});

test("collections say whether they are shared without exposing the token", async () => {
  const { db } = fakeDb(() => [
    { id: "c1", name: "A", description: "", share_token: "secret-token", updated_at: "2026-12-01", collection_items: [{ item_id: "x", added_at: "1" }, { item_id: "y", added_at: "2" }] },
  ]);
  const [c] = await new SupabaseUserStore(db, USER).collections();
  assert.equal(c.shared, true);
  assert.deepEqual(c.itemIds, ["y", "x"]);
  assert.ok(!JSON.stringify(c).includes("secret-token"));
});

test("database errors become StoreErrors with their code", async () => {
  const db = { rpc: () => Promise.resolve({ data: null, error: { message: "nope", code: "23514" } }) } as unknown as SupabaseClient;
  await assert.rejects(new SupabaseUserStore(db, USER).setBriefFields(PROJECT, {}), (e) => e instanceof StoreError && e.code === "23514");
});
