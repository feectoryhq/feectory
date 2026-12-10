import assert from "node:assert/strict";
import { test } from "node:test";
import { BriefRevisions, MAX_PROJECT_LIST, RELOAD_THROTTLE_MS, addIds, parseBriefResult, removeIds, shouldReload, updateUses } from "@/libs/dashboard/workspace-writes";

test("focus reloads are throttled and skipped while writes are pending", () => {
  assert.equal(shouldReload({ now: RELOAD_THROTTLE_MS, lastLoad: 0, pendingWrites: 0 }), true);
  assert.equal(shouldReload({ now: RELOAD_THROTTLE_MS - 1, lastLoad: 0, pendingWrites: 0 }), false);
  assert.equal(shouldReload({ now: 10 * RELOAD_THROTTLE_MS, lastLoad: 0, pendingWrites: 1 }), false);
});

test("adding IDs skips ones already there and stops at the cap", () => {
  assert.deepEqual(addIds(["a", "b"], ["b", "c", "c"]), { next: ["a", "b", "c"], added: ["c"] });
  assert.deepEqual(addIds(["a"], ["x", "y"], true), { next: ["x", "y", "a"], added: ["x", "y"] });
  const full = Array.from({ length: MAX_PROJECT_LIST - 1 }, (_, i) => `i${i}`);
  assert.deepEqual(addIds(full, ["n1", "n2"]).added, ["n1"]);
  assert.deepEqual(removeIds(["a", "b", "c"], ["b"]), ["a", "c"]);
});

test("reference labels follow adds and removals", () => {
  assert.deepEqual(updateUses({ a: "Tone", b: "CTA" }, { added: ["c"], removed: ["b"], use: "Opener" }), { a: "Tone", c: "Opener" });
  assert.deepEqual(updateUses({ a: "Tone" }, { added: ["c"] }), { a: "Tone" });
});

test("reads the brief RPC's result, including conflicts", () => {
  assert.deepEqual(parseBriefResult(null), { found: false });
  assert.deepEqual(parseBriefResult({ found: false }), { found: false });
  assert.deepEqual(parseBriefResult({ found: true, conflict: true, brief: { goal: "theirs" }, brief_rev: 4 }), { found: true, conflict: true, brief: { goal: "theirs" }, briefRev: 4 });
  assert.deepEqual(parseBriefResult({ found: true, brief_rev: "2" }), { found: true, conflict: false, brief: {}, briefRev: 2 });
});

test("saves from one tab expect the revision their previous save produces", () => {
  const revs = new BriefRevisions();
  revs.reset([["p", 3]]);
  assert.equal(revs.claim("p"), 3);
  assert.equal(revs.claim("p"), 4, "a second queued save expects the first one's result");
  revs.set("p", 9);
  assert.equal(revs.claim("p"), 9, "after a conflict, the returned revision is used");
  assert.equal(revs.claim("new"), 0);
});
