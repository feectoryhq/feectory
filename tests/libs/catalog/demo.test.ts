import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_CATALOG, demoCatalogProvider } from "@/libs/catalog/demo";

const { apps, appGroups, items, slideshows, hooks, appNotes, itemNotes } = DEMO_CATALOG;

function assertUnique(ids: string[], what: string) {
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, [], `duplicate ${what} IDs`);
}

test("the provider returns the demo catalog", async () => {
  assert.equal(demoCatalogProvider.name, "demo");
  assert.equal(await demoCatalogProvider.getCatalog(), DEMO_CATALOG);
});

test("every app, item, slideshow and hook has a unique ID", () => {
  assertUnique(apps.map((a) => a.slug), "app");
  assertUnique(items.map((i) => i.id), "item");
  assertUnique(slideshows.map((s) => s.id), "slideshow");
  assertUnique(hooks.map((h) => h.id), "hook");
});

test("every app belongs to a listed category", () => {
  for (const app of apps) assert.ok(appGroups.includes(app.group), `${app.slug} is in unknown group ${app.group}`);
});

test("every item points at an app and copies its name, initial and colour", () => {
  const bySlug = new Map(apps.map((a) => [a.slug, a]));
  for (const item of items) {
    const app = item.appSlug ? bySlug.get(item.appSlug) : undefined;
    assert.ok(app, `${item.id} points at unknown app ${item.appSlug}`);
    assert.equal(item.app, app.name);
    assert.equal(item.initial, app.initial);
    assert.equal(item.appColor, app.color);
  }
});

test("slideshows point at existing apps and items", () => {
  const slugs = new Set(apps.map((a) => a.slug));
  const itemIds = new Set(items.map((i) => i.id));
  for (const show of slideshows) {
    assert.ok(slugs.has(show.appSlug), `${show.id} points at unknown app ${show.appSlug}`);
    if (show.itemId) assert.ok(itemIds.has(show.itemId), `${show.id} points at unknown item ${show.itemId}`);
    assert.equal(show.count, show.slides.length);
  }
});

test("notes are keyed by existing apps and items, and every demo item has a breakdown", () => {
  const slugs = new Set(apps.map((a) => a.slug));
  for (const slug of Object.keys(appNotes)) assert.ok(slugs.has(slug), `notes for unknown app ${slug}`);
  const itemIds = new Set(items.map((i) => i.id));
  for (const id of Object.keys(itemNotes)) assert.ok(itemIds.has(id), `notes for unknown item ${id}`);
  for (const item of items) assert.ok(itemNotes[item.id], `${item.id} has no breakdown`);
});

test("breakdown segments run forwards without gaps or overlaps", () => {
  for (const [id, notes] of Object.entries(itemNotes)) {
    notes.segments.forEach((seg, i) => {
      assert.ok(seg.end > seg.start, `${id} segment ${seg.label} ends before it starts`);
      if (i > 0) assert.equal(seg.start, notes.segments[i - 1].end, `${id} segment ${seg.label} doesn't follow the previous one`);
    });
  }
});
