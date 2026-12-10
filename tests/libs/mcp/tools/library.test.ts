import assert from "node:assert/strict";
import { test } from "node:test";
import { ToolError } from "@/libs/mcp/errors";
import { getItem, getSlideshow, listAppItems, listApps, searchLibrary } from "@/libs/mcp/tools/library";
import { DEMO_CATALOG } from "@/libs/catalog/demo";
import { FakeStore, SITE, testCatalog, testContext, testProvider } from "../../../helpers/mcp";

const notFound = (e: unknown) => e instanceof ToolError && e.code === "not_found";

test("search_library returns summaries and a cursor", async () => {
  const { data, summary } = await searchLibrary.run({ app_slug: "lumen", limit: 1 }, testContext());
  assert.equal(data.items.length, 1);
  assert.ok(data.nextCursor);
  assert.match(summary, /Found 1 item/);
  assert.ok(!("breakdown" in data.items[0]), "lists never carry breakdowns");
});

test("get_item returns the breakdown and app patterns", async () => {
  const { data } = await getItem.run({ item_id: "lumen-2am" }, testContext());
  assert.ok(data.item.breakdown);
  assert.ok(data.item.breakdown.transcript);
  assert.equal(data.item.media, undefined, "no media unless asked");
  assert.deepEqual(data.item.appPatterns, DEMO_CATALOG.appNotes.lumen?.patterns ?? []);
});

test("get_item says there's no breakdown rather than inventing one", async () => {
  const catalog = testCatalog();
  catalog.itemNotes = { ...catalog.itemNotes };
  delete catalog.itemNotes["lumen-2am"];
  const ctx = testContext(new FakeStore(), testProvider(catalog));
  const { data, summary } = await getItem.run({ item_id: "lumen-2am" }, ctx);
  assert.equal(data.item.breakdown, null);
  assert.equal(data.item.hasBreakdown, false);
  assert.match(summary, /No breakdown/);
});

test("get_item with media returns a signed link, or a warning when it fails", async () => {
  const { data } = await getItem.run({ item_id: "hosted-1", include_media: true }, testContext());
  assert.deepEqual(data.item.media, {
    type: "hosted",
    video: { url: "https://media.example.com/hosted-1.mp4?sig=x", expiresAt: "2026-12-10T12:00:00Z" },
    width: 1080,
    height: 1920,
    durationSeconds: 21,
  });
  const original = console.error;
  console.error = () => {};
  try {
    const failing = testContext(new FakeStore(), testProvider(testCatalog(), () => Promise.reject(new Error("down"))));
    const { data: partial } = await getItem.run({ item_id: "hosted-1", include_media: true }, failing);
    assert.equal(partial.item.media?.type === "hosted" && partial.item.media.video, null);
    assert.equal(partial.item.warnings?.length, 1);
  } finally {
    console.error = original;
  }
});

test("unknown or unpublished items are not found", async () => {
  await assert.rejects(getItem.run({ item_id: "removed-item" }, testContext()), notFound);
  await assert.rejects(getSlideshow.run({ slideshow_id: "nope" }, testContext()), notFound);
  await assert.rejects(listAppItems.run({ app_slug: "nope" }, testContext()), notFound);
});

test("list_apps marks the apps the person follows", async () => {
  const { data } = await listApps.run({}, testContext());
  assert.equal(data.apps.find((a) => a.slug === "lumen")?.following, true);
  assert.equal(data.apps.find((a) => a.slug !== "lumen")?.following, false);
});

test("list_app_items lists posts or slideshows with the app's notes", async () => {
  const posts = await listAppItems.run({ app_slug: "lumen" }, testContext());
  assert.ok(posts.data.items?.every((i) => i.appSlug === "lumen"));
  assert.ok(posts.data.app.notes);
  const shows = await listAppItems.run({ app_slug: "lumen", content: "slideshows" }, testContext());
  assert.ok(shows.data.slideshows?.length);
  assert.equal(shows.data.items, undefined);
});

test("get_slideshow returns numbered slides", async () => {
  const show = DEMO_CATALOG.slideshows[0];
  const { data } = await getSlideshow.run({ slideshow_id: show.id }, testContext());
  assert.equal(data.slideshow.slides.length, show.slides.length);
  assert.equal(data.slideshow.slides[0].index, 1);
  assert.equal(data.slideshow.url, `${SITE}/dashboard/slideshows/${show.id}`);
});
