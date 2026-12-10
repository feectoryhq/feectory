import assert from "node:assert/strict";
import { test } from "node:test";
import { ToolError } from "@/libs/mcp/errors";
import { StoreError, type SaveDraft } from "@/libs/mcp/store";
import { SLIDE_PALETTE, saveHookDraft, saveScriptDraft, saveSlideshowDraft } from "@/libs/mcp/tools/drafts";
import { CLIENT, FakeStore, PROJECT, testContext } from "../../../helpers/mcp";

const code = (c: string) => (e: unknown) => e instanceof ToolError && e.code === c;
const saved = (store: FakeStore) => store.callsTo("saveDraft").at(-1)!.args[0] as SaveDraft;

test("hook drafts keep published references only and record the client", async () => {
  const store = new FakeStore();
  const { data } = await saveHookDraft.run(
    { project_id: PROJECT, hooks: [{ text: "Line one", angle: "Curiosity", reference_item_id: "lumen-2am" }, { text: "Line two", reference_item_id: "gone" }] },
    testContext(store)
  );
  const d = saved(store);
  assert.deepEqual(d.body, { hooks: [{ text: "Line one", angle: "Curiosity", referenceItemId: "lumen-2am" }, { text: "Line two" }] });
  assert.equal(d.title, "Hook ideas");
  assert.equal(d.clientId, CLIENT);
  assert.equal(d.clientName, "Claude");
  assert.equal(data.replaced, false);
  assert.equal(data.draft.source, "mcp");
});

test("script drafts are stored in camelCase with known references", async () => {
  const store = new FakeStore();
  await saveScriptDraft.run(
    {
      project_id: PROJECT,
      title: "Script",
      duration_seconds: 20,
      sections: [{ label: "Hook", start: 0, end: 3, voiceover: "Hi", on_screen_text: "2am" }],
      reference_item_ids: ["lumen-2am", "gone"],
    },
    testContext(store)
  );
  assert.deepEqual(saved(store).body, {
    durationSeconds: 20,
    referenceItemIds: ["lumen-2am"],
    sections: [{ label: "Hook", start: 0, end: 3, voiceover: "Hi", onScreenText: "2am" }],
  });
});

test("slideshow drafts fill in missing roles, notes and colours", async () => {
  const store = new FakeStore();
  await saveSlideshowDraft.run(
    { project_id: PROJECT, title: "Carousel", platform: "Instagram", slides: [{ text: "One", bg: "#aabbcc" }, { text: "Two", role: "Payoff" }], reference_slideshow_id: "nope" },
    testContext(store)
  );
  assert.deepEqual(saved(store).body, {
    platform: "Instagram",
    slides: [
      { text: "One", role: "", note: "", bg: "#AABBCC" },
      { text: "Two", role: "Payoff", note: "", bg: SLIDE_PALETTE[1] },
    ],
  });
});

test("replacing needs a draft of the same kind in the same project", async () => {
  const store = new FakeStore();
  store.draftRows = [{ id: "ffffffff-0000-4000-8000-000000000006", projectId: PROJECT, kind: "hook", title: "Old", body: {}, source: "mcp", clientName: null, createdAt: "x", updatedAt: "x" }];
  const { data } = await saveHookDraft.run({ project_id: PROJECT, draft_id: "ffffffff-0000-4000-8000-000000000006", hooks: [{ text: "v2" }] }, testContext(store));
  assert.equal(data.replaced, true);
  assert.equal(saved(store).title, null, "keeps the old title when none is sent");
  await assert.rejects(
    saveScriptDraft.run({ project_id: PROJECT, draft_id: "ffffffff-0000-4000-8000-000000000006", title: "S", sections: [{ label: "a" }] }, testContext(store)),
    code("not_found")
  );
});

test("another user's project and the draft cap become clear errors", async () => {
  const store = new FakeStore();
  store.fail.saveDraft = new StoreError("insert violates foreign key", "23503");
  await assert.rejects(saveHookDraft.run({ project_id: PROJECT, hooks: [{ text: "x" }] }, testContext(store)), code("not_found"));
  store.fail.saveDraft = new StoreError("draft_limit", "P0001");
  await assert.rejects(saveHookDraft.run({ project_id: PROJECT, hooks: [{ text: "x" }] }, testContext(store)), code("limit_reached"));
});
