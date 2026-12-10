import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, countByKind, draftFromRow, draftText, hookBody, relativeTime, scriptBody, slideshowBody, sourceLabel, type ProjectDraft } from "@/libs/dashboard/drafts";

const row = { id: "d", kind: "hook" as const, title: "T", body: null, previous_body: { hooks: [] }, source: "mcp", client_name: "Claude", created_at: "c", updated_at: "u" };

test("rows map to drafts, with undo available when there's a previous body", () => {
  const d = draftFromRow(row);
  assert.deepEqual(d.body, {});
  assert.equal(d.hasPrevious, true);
  assert.equal(draftFromRow({ ...row, previous_body: null, source: "weird" }).source, "app");
});

test("labels say who wrote the draft", () => {
  assert.equal(sourceLabel({ source: "mcp", clientName: "Claude" }), "From Claude");
  assert.equal(sourceLabel({ source: "mcp", clientName: null }), "From your assistant");
  assert.equal(sourceLabel({ source: "app", clientName: null }), "You");
});

test("malformed bodies read as empty instead of breaking the page", () => {
  assert.deepEqual(hookBody({ hooks: [{ text: "a" }, { nope: 1 }, "x"] }).hooks, [{ text: "a", angle: undefined, referenceItemId: undefined }]);
  assert.deepEqual(scriptBody({ sections: "x" }).sections, []);
  const s = slideshowBody({ platform: "YouTube", slides: [{ text: "a", bg: "url(evil)" }] });
  assert.equal(s.platform, "TikTok");
  assert.equal(s.slides[0].bg, "#3B3F52", "only hex colours reach the style attribute");
});

test("drafts copy as plain text", () => {
  const hook: ProjectDraft = { ...draftFromRow(row), body: { hooks: [{ text: "One", angle: "Curiosity" }, { text: "Two" }] } };
  assert.equal(draftText(hook), "T\n\n1. One (Curiosity)\n2. Two");
  const script = { kind: "script" as const, title: "", body: { sections: [{ label: "Hook", start: 0, end: 3, voiceover: "Hi" }], caption: "Cap" } };
  assert.equal(draftText(script), "Hook [0:00–0:03]\nVoiceover: Hi\n\nCaption: Cap");
  const show = { kind: "slideshow" as const, title: "C", body: { slides: [{ text: "A", role: "Hook" }] } };
  assert.equal(draftText(show), "C\n\n1. A (Hook)");
});

test("counts per kind, clock and relative times", () => {
  const d = draftFromRow(row);
  assert.deepEqual(countByKind([d, d, { ...d, kind: "script" }]), { hook: 2, script: 1, slideshow: 0 });
  assert.equal(clock(65), "1:05");
  assert.equal(clock(undefined), "");
  const now = Date.parse("2026-12-10T12:00:00Z");
  assert.equal(relativeTime("2026-12-10T11:59:40Z", now), "just now");
  assert.equal(relativeTime("2026-12-10T11:30:00Z", now), "30 min ago");
  assert.equal(relativeTime("2026-12-10T09:00:00Z", now), "3 h ago");
  assert.equal(relativeTime("2026-12-08T12:00:00Z", now), "2 d ago");
  assert.equal(relativeTime("2026-11-03T12:00:00Z", now), "Nov 3");
});
