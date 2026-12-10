import assert from "node:assert/strict";
import { test } from "node:test";
import { appsPage, indexCatalog, itemBreakdown, itemSummary, searchItems, searchPage, targetAppFor } from "@/libs/mcp/catalog-queries";
import { ToolError } from "@/libs/mcp/errors";
import { MAX_DEPTH } from "@/libs/mcp/schemas";
import type { Catalog } from "@/libs/catalog/types";
import { SITE, testCatalog } from "../../helpers/mcp";

const index = indexCatalog(testCatalog());

test("a search needs a query or a filter", () => {
  assert.throws(() => searchItems(index, {}), (e) => e instanceof ToolError && e.code === "invalid_input");
  assert.throws(() => searchItems(index, { query: "   " }), (e) => e instanceof ToolError && e.code === "invalid_input");
});

test("finds items by words in the hook, ranked by relevance", () => {
  const results = searchItems(index, { query: "scrolling 2am" });
  assert.equal(results[0].id, "lumen-2am");
  assert.ok(results.every((i) => i.id !== "pocketly-pov" || /scroll/i.test(i.hook + i.caption)));
});

test("filters combine, and newest sorts by date", () => {
  const lumen = searchItems(index, { app_slug: "lumen", sort: "newest" });
  assert.ok(lumen.length > 0);
  assert.ok(lumen.every((i) => i.appSlug === "lumen"));
  for (let i = 1; i < lumen.length; i++) assert.ok(lumen[i - 1].publishedAt >= lumen[i].publishedAt);
  assert.ok(searchItems(index, { platform: "TikTok", kind: "Ad" }).every((i) => i.platform === "TikTok" && i.kind === "Ad"));
  assert.ok(searchItems(index, { published_after: "2026-12-01" }).every((i) => i.publishedAt >= "2026-12-01"));
});

test("a search can't page past its depth cap", () => {
  const items = Array.from({ length: 150 }, (_, n) => ({ ...index.catalog.items[0], id: `x-${n}`, hook: "same hook" }));
  const big = indexCatalog({ ...index.catalog, items } as Catalog);
  let page = searchPage(big, { query: "same" }, { limit: 20 });
  let seen = page.rows.length;
  while (page.nextCursor) {
    page = searchPage(big, { query: "same" }, { limit: 20, cursor: page.nextCursor });
    seen += page.rows.length;
  }
  assert.equal(seen, MAX_DEPTH);
  assert.equal(page.truncated, true);
});

test("summaries map fields explicitly, with a thumbnail only for hosted thumbs", () => {
  const hosted = itemSummary(index.item("hosted-1")!, index.catalog, SITE);
  assert.equal(hosted.url, `${SITE}/dashboard/library/hosted-1`);
  assert.equal(hosted.thumbnailUrl, `${SITE}/api/media/hosted-1/thumb`);
  const plain = itemSummary(index.item("lumen-2am")!, index.catalog, SITE);
  assert.equal(plain.thumbnailUrl, undefined);
  for (const key of ["bg", "appColor", "initial", "pending", "media", "date"]) assert.ok(!(key in plain), key);
});

test("breakdowns rename why/segments and drop display-only fields", () => {
  const analysis = index.catalog.itemNotes["lumen-2am"];
  const b = itemBreakdown(analysis, true)!;
  assert.equal(b.whyItWorks.summary, analysis.why.summary);
  assert.equal(b.structure.length, analysis.segments.length);
  for (const s of b.structure) assert.deepEqual(Object.keys(s).sort(), ["end", "label", "start", "text"]);
  assert.ok(!("hookAccent" in b));
  assert.ok(b.transcript);
  assert.equal(itemBreakdown(analysis, false)!.transcript, undefined);
  assert.equal(itemBreakdown(undefined, true), null, "no breakdown is null, never invented");
});

test("apps can be filtered by group and words", () => {
  const page = appsPage(index, { group: "health" }, { limit: 50 });
  assert.ok(page.rows.length > 0 && page.rows.every((a) => a.group === "Health"));
});

test("target apps match catalog apps, or get a stable colour", () => {
  const colors = ["#111111", "#222222", "#333333"];
  assert.deepEqual(targetAppFor(index, "  lumen ", colors), { name: "Lumen", initial: "L", color: index.app("lumen")!.color });
  const made = targetAppFor(index, "zeta app", colors);
  assert.equal(made.initial, "Z");
  assert.ok(colors.includes(made.color));
  assert.deepEqual(targetAppFor(index, "zeta app", colors), made);
});
