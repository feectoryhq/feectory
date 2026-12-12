import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import {
  AddProjectReferencesInput,
  BriefInput,
  CreateProjectInput,
  GetItemInput,
  SaveHookDraftInput,
  SaveScriptDraftInput,
  SaveSlideshowDraftInput,
  SearchLibraryInput,
  UpdateProjectBriefInput,
} from "@/libs/mcp/schemas";
import { PROJECT } from "../../helpers/mcp";

const ok = (shape: z.ZodRawShape, value: unknown) => z.object(shape).safeParse(value).success;

test("search limits and enums", () => {
  assert.ok(ok(SearchLibraryInput, { query: "hooks", limit: 20 }));
  assert.ok(!ok(SearchLibraryInput, { limit: 21 }));
  assert.ok(!ok(SearchLibraryInput, { platform: "Link" }), "Link is not a filter");
  assert.ok(!ok(SearchLibraryInput, { query: "x".repeat(201) }));
  assert.ok(!ok(SearchLibraryInput, { published_after: "Dec 1" }));
});

test("IDs follow the database's limits", () => {
  assert.ok(!ok(GetItemInput, { item_id: "" }));
  assert.ok(!ok(GetItemInput, { item_id: "x".repeat(201) }));
  assert.ok(!ok(UpdateProjectBriefInput, { project_id: "not-a-uuid", brief: { goal: "x" } }));
});

test("briefs accept known fields up to 4000 characters, and at least one", () => {
  assert.ok(BriefInput.safeParse({ goal: "x".repeat(4000) }).success);
  assert.ok(!BriefInput.safeParse({ goal: "x".repeat(4001) }).success);
  assert.ok(!BriefInput.safeParse({ evil: "x" }).success);
  assert.ok(!ok(UpdateProjectBriefInput, { project_id: PROJECT, brief: {} }));
  assert.ok(!ok(UpdateProjectBriefInput, { project_id: PROJECT, brief: { goal: "x" }, mode: "wipe" }));
});

test("write tools cap counts and lengths", () => {
  assert.ok(!ok(CreateProjectInput, { name: "" }));
  assert.ok(!ok(CreateProjectInput, { name: "x", reference_item_ids: Array(21).fill("a") }));
  assert.ok(!ok(AddProjectReferencesInput, { project_id: PROJECT, item_ids: Array(21).fill("a") }));
  assert.ok(!ok(AddProjectReferencesInput, { project_id: PROJECT, use: "Hook" }));
  assert.ok(!ok(SaveHookDraftInput, { project_id: PROJECT, hooks: [] }));
  assert.ok(!ok(SaveHookDraftInput, { project_id: PROJECT, hooks: [{ text: "x".repeat(301) }] }));
  assert.ok(!ok(SaveScriptDraftInput, { project_id: PROJECT, title: "t", sections: Array(31).fill({ label: "a" }) }));
  assert.ok(!ok(SaveScriptDraftInput, { project_id: PROJECT, title: "t", sections: [{ label: "a" }], caption: "x".repeat(2201) }));
  assert.ok(ok(SaveSlideshowDraftInput, { project_id: PROJECT, title: "t", platform: "TikTok", slides: [{ text: "a", bg: "#AABBCC" }] }));
  assert.ok(!ok(SaveSlideshowDraftInput, { project_id: PROJECT, title: "t", platform: "TikTok", slides: [{ text: "a", bg: "red" }] }));
  assert.ok(!ok(SaveSlideshowDraftInput, { project_id: PROJECT, title: "t", platform: "YouTube", slides: [{ text: "a" }] }));
  assert.ok(!ok(SaveSlideshowDraftInput, { project_id: PROJECT, title: "t", platform: "TikTok", slides: Array(21).fill({ text: "a" }) }));
});
