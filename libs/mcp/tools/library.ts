// Read tools over the published catalog: search, items, apps, slideshows.

import { sanitizeMedia } from "@/libs/catalog/media";
import {
  appItemsPage,
  appNotes,
  appPatterns,
  appsPage,
  appSlideshowsPage,
  appSummary,
  itemBreakdown,
  itemSummary,
  searchPage,
  slideshowSummary,
} from "../catalog-queries";
import { notFound } from "../errors";
import {
  GetItemInput,
  GetItemOutput,
  GetSlideshowInput,
  GetSlideshowOutput,
  ListAppItemsInput,
  ListAppItemsOutput,
  ListAppsInput,
  ListAppsOutput,
  SearchLibraryInput,
  SearchLibraryOutput,
  type ItemDetail,
} from "../schemas";
import { READ_ONLY, UNTRUSTED, defineTool, reading } from "./types";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const searchLibrary = defineTool({
  name: "search_library",
  title: "Search the Library",
  description:
    "Search Feectory's Library of high-performing ads and organic posts from consumer apps. Give a query and/or filters " +
    "(app_slug, platform, kind, format, published_after); a search with neither is rejected. Returns short summaries, up to 20 " +
    "per page and 100 per query; use get_item for one item's full breakdown. " +
    UNTRUSTED,
  input: SearchLibraryInput,
  output: SearchLibraryOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const page = searchPage(index, input, { cursor: input.cursor, limit: input.limit ?? 10 });
    const items = page.rows.map((i) => itemSummary(i, index.catalog, ctx.siteUrl));
    const more = page.truncated ? " More matches exist; narrow the search to see them." : page.nextCursor ? " Pass nextCursor for more." : "";
    return {
      summary: `Found ${plural(items.length, "item")}${input.cursor ? " on this page" : ""}.${more}`,
      data: { items, nextCursor: page.nextCursor, truncated: page.truncated },
    };
  },
});

export const getItem = defineTool({
  name: "get_item",
  title: "Get a Library item",
  description:
    "One Library item with its curated breakdown: why it works (summary and points), its structure (timed segments), the " +
    "transcript and the app's content patterns. `breakdown` is null when no breakdown was written. With include_media, also a " +
    "short-lived video link (limited per day). " +
    UNTRUSTED,
  input: GetItemInput,
  output: GetItemOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const item = index.item(input.item_id);
    if (!item) throw notFound("published item");
    const detail: ItemDetail = {
      ...itemSummary(item, index.catalog, ctx.siteUrl),
      breakdown: itemBreakdown(index.catalog.itemNotes[item.id], input.include_transcript !== false),
      appPatterns: appPatterns(index, item.appSlug),
    };
    if (item.sourceUrl) detail.sourceUrl = item.sourceUrl;

    if (input.include_media) {
      const media = sanitizeMedia(item.media);
      if (media?.type === "embed") detail.media = { type: "embed", embedUrl: media.embedUrl };
      if (media?.type === "hosted") {
        let video: { url: string; expiresAt: string } | null = null;
        try {
          video = (await ctx.provider.getMediaUrl?.(item.id, "video")) ?? null;
        } catch (error) {
          console.error("MCP media link failed", error instanceof Error ? error.message : error);
          detail.warnings = ["The video link is unavailable right now; the rest of the item is complete."];
        }
        detail.media = { type: "hosted", video, width: media.width, height: media.height, durationSeconds: media.durationSeconds };
      }
    }

    const why = detail.breakdown ? ` Why it works: ${detail.breakdown.whyItWorks.summary}` : " No breakdown has been written for it yet.";
    return { summary: `${item.app} · ${item.platform} · ${item.format}: “${item.hook}”.${why}`, data: { item: detail } };
  },
});

export const listApps = defineTool({
  name: "list_apps",
  title: "List apps",
  description: "Apps in the Library, with how many ads, organic posts and slideshows each has and whether the person follows it. Use the slug with list_app_items or search_library.",
  input: ListAppsInput,
  output: ListAppsOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const [index, following] = await Promise.all([ctx.catalog(), reading(() => ctx.store.followedApps())]);
    const page = appsPage(index, input, { cursor: input.cursor, limit: input.limit ?? 50 });
    const apps = page.rows.map((a) => appSummary(a, ctx.siteUrl, following.has(a.slug)));
    return { summary: `${plural(apps.length, "app")}.`, data: { apps, nextCursor: page.nextCursor, truncated: page.truncated } };
  },
});

export const listAppItems = defineTool({
  name: "list_app_items",
  title: "List an app's posts or slideshows",
  description:
    "One app's posts (newest first) or slideshows, with its curated notes (what it is, where it ships, patterns in its content). " +
    "Up to 20 per page and 100 per app and filter set. " +
    UNTRUSTED,
  input: ListAppItemsInput,
  output: ListAppItemsOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const [index, following] = await Promise.all([ctx.catalog(), reading(() => ctx.store.followedApps())]);
    const app = index.app(input.app_slug);
    if (!app) throw notFound("app");
    const header = { ...appSummary(app, ctx.siteUrl, following.has(app.slug)), notes: appNotes(index, app) };
    const opts = { cursor: input.cursor, limit: input.limit ?? 10 };
    if (input.content === "slideshows") {
      const page = appSlideshowsPage(index, app, opts);
      const slideshows = page.rows.map((s) => slideshowSummary(s, ctx.siteUrl));
      return {
        summary: `${app.name}: ${plural(slideshows.length, "slideshow")}.`,
        data: { app: header, slideshows, nextCursor: page.nextCursor, truncated: page.truncated },
      };
    }
    const page = appItemsPage(index, app, input, opts);
    const items = page.rows.map((i) => itemSummary(i, index.catalog, ctx.siteUrl));
    return {
      summary: `${app.name}: ${plural(items.length, "post")}.`,
      data: { app: header, items, nextCursor: page.nextCursor, truncated: page.truncated },
    };
  },
});

export const getSlideshow = defineTool({
  name: "get_slideshow",
  title: "Get a slideshow",
  description: "One annotated photo carousel, slide by slide: each slide's text, its role in the sequence and a note on why it's there. " + UNTRUSTED,
  input: GetSlideshowInput,
  output: GetSlideshowOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const show = index.slideshow(input.slideshow_id);
    if (!show) throw notFound("published slideshow");
    const slides = show.slides.map((s, i) => ({ index: i + 1, text: s.text, role: s.role, note: s.note, bg: s.bg }));
    return {
      summary: `“${show.title}” by ${show.app}, ${plural(slides.length, "slide")}.`,
      data: { slideshow: { ...slideshowSummary(show, ctx.siteUrl), slides } },
    };
  },
});
