import assert from "node:assert/strict";
import { test } from "node:test";
import { indexCatalog } from "@/libs/mcp/catalog-queries";
import { ToolError } from "@/libs/mcp/errors";
import { StoreError } from "@/libs/mcp/store";
import { APP_COLORS } from "@/libs/dashboard/project-data";
import { MAX_PROJECTS, addProjectReferences, createProject, getProject, listProjects, sanitizeMentions, updateProjectBrief } from "@/libs/mcp/tools/projects";
import { DEMO_CATALOG } from "@/libs/catalog/demo";
import { FakeStore, OTHER_PROJECT, PROJECT, project, testCatalog, testContext } from "../../../helpers/mcp";

const code = (c: string) => (e: unknown) => e instanceof ToolError && e.code === c;

test("mentions are kept only for published items", () => {
  const index = indexCatalog(testCatalog());
  assert.equal(sanitizeMentions("See @[2am](lumen-2am) and @[old](gone)", index), "See @[2am](lumen-2am) and old");
});

test("list_projects filters by status", async () => {
  const store = new FakeStore();
  store.projectRows = [project(), project({ id: OTHER_PROJECT, status: "Published" })];
  const { data } = await listProjects.run({ status: "Published" }, testContext(store));
  assert.deepEqual(data.projects.map((p) => p.id), [OTHER_PROJECT]);
});

test("get_project returns the brief, references with their use, and drafts", async () => {
  const store = new FakeStore();
  store.draftRows = [{ id: "d1", projectId: PROJECT, kind: "hook", title: "Openers", body: {}, source: "mcp", clientName: "Claude", createdAt: "x", updatedAt: "x" }];
  const { data } = await getProject.run({ project_id: PROJECT }, testContext(store));
  assert.equal(data.project.brief.goal, "Grow");
  assert.equal(data.project.brief.cta, "");
  assert.equal((data.project.references[0] as { use: string }).use, "Opener");
  assert.deepEqual(data.project.references[1], { id: "gone-item", available: false });
  assert.equal(data.project.hooks[0].id, DEMO_CATALOG.hooks[0].id);
  assert.equal(data.project.drafts?.[0].url, `https://app.example.com/dashboard/projects/${PROJECT}#drafts`);
  const without = await getProject.run({ project_id: PROJECT, include_drafts: false }, testContext(store));
  assert.equal(without.data.project.drafts, undefined);
});

test("someone else's project is just not found", async () => {
  await assert.rejects(getProject.run({ project_id: OTHER_PROJECT }, testContext()), code("not_found"));
  await assert.rejects(updateProjectBrief.run({ project_id: OTHER_PROJECT, brief: { goal: "x" } }, testContext()), code("not_found"));
  await assert.rejects(addProjectReferences.run({ project_id: OTHER_PROJECT, item_ids: ["lumen-2am"] }, testContext()), code("not_found"));
});

test("create_project fills the target app, sanitises the brief and skips unknown references", async () => {
  const store = new FakeStore();
  const { data } = await createProject.run(
    { name: "Spring", target_app: { name: "Brand new" }, brief: { goal: "@[x](nope) grow" }, reference_item_ids: ["lumen-2am", "lumen-2am", "nope"] },
    testContext(store)
  );
  const created = store.callsTo("createProject")[0].args[0] as { targetApp: { initial: string; color: string }; brief: { goal: string }; refIds: string[]; status: string };
  assert.equal(created.targetApp.initial, "B");
  assert.ok(APP_COLORS.includes(created.targetApp.color));
  assert.equal(created.brief.goal, "x grow");
  assert.deepEqual(created.refIds, ["lumen-2am"]);
  assert.equal(created.status, "Idea");
  assert.deepEqual(data.skipped, [{ id: "nope", reason: "not_found" }]);
});

test("create_project stops at the project cap", async () => {
  const store = new FakeStore();
  store.projectRows = Array.from({ length: MAX_PROJECTS }, () => project());
  await assert.rejects(createProject.run({ name: "One more" }, testContext(store)), code("limit_reached"));
});

test("update_project_brief merges by default and replaces only when asked", async () => {
  const store = new FakeStore();
  const merged = await updateProjectBrief.run({ project_id: PROJECT, brief: { cta: "Install" } }, testContext(store));
  assert.equal(store.callsTo("setBriefFields").length, 1);
  assert.deepEqual(merged.data.project.brief, { goal: "Grow", audience: "", hookAngle: "", cta: "Install", deliverables: "" });
  await updateProjectBrief.run({ project_id: PROJECT, brief: { goal: "New" }, mode: "replace" }, testContext(store));
  assert.equal(store.callsTo("replaceBrief").length, 1);
});

test("a brief over the size limit is a clear limit error", async () => {
  const store = new FakeStore();
  store.fail.setBriefFields = new StoreError("violates check", "23514");
  await assert.rejects(updateProjectBrief.run({ project_id: PROJECT, brief: { goal: "x" } }, testContext(store)), code("limit_reached"));
});

test("add_project_references adds known IDs to each list and reports the rest", async () => {
  const store = new FakeStore();
  const hook = DEMO_CATALOG.hooks[1].id;
  const { data } = await addProjectReferences.run({ project_id: PROJECT, item_ids: ["lumen-2am", "nope"], hook_ids: [hook], use: "Tone" }, testContext(store));
  assert.deepEqual(store.callsTo("addToProject").map((c) => c.args.slice(1)), [
    ["ref_ids", ["lumen-2am"], "Tone"],
    ["hook_ids", [hook], null],
  ]);
  assert.deepEqual(data.added, { items: ["lumen-2am"], hooks: [hook], slideshows: [] });
  assert.deepEqual(data.skipped, [{ id: "nope", reason: "not_found" }]);
  await assert.rejects(addProjectReferences.run({ project_id: PROJECT }, testContext(store)), code("invalid_input"));
});
