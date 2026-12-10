// Read-only views of the published catalog for the MCP tools: search,
// filters, explicit field mapping and capped pagination. Works over any
// CatalogProvider's `Catalog`, so self-hosted catalogs behave the same.
//
// Fields are mapped one by one (never spread), so new catalog fields can't
// leak into MCP output by accident.

import { getAppProfile } from "@/components/dashboard/apps/app-profiles";
import { hasMediaVariant, mediaPath } from "@/libs/catalog/media";
import type { Catalog } from "@/libs/catalog/types";
import { EMPTY_ANALYSIS, hasBreakdown } from "@/libs/dashboard/ad-detail";
import { routes } from "@/libs/dashboard/routes";
import type { AdAnalysis, LibraryItem, Slideshow, TrackedApp } from "@/types/dashboard";
import { paginate, queryKey, type Page } from "./cursor";
import { ToolError } from "./errors";
import { MAX_APPS_DEPTH, MAX_DEPTH, type ItemDetail, type ItemSummary } from "./schemas";

/** Lookups over one catalog, built once per request. */
export interface CatalogIndex {
  catalog: Catalog;
  item(id: string): LibraryItem | null;
  app(slug: string | null | undefined): TrackedApp | null;
  slideshow(id: string): Slideshow | null;
  hook(id: string): Catalog["hooks"][number] | null;
}

export function indexCatalog(catalog: Catalog): CatalogIndex {
  const items = new Map(catalog.items.map((i) => [i.id, i]));
  const apps = new Map(catalog.apps.map((a) => [a.slug, a]));
  const slideshows = new Map(catalog.slideshows.map((s) => [s.id, s]));
  const hooks = new Map(catalog.hooks.map((h) => [h.id, h]));
  return {
    catalog,
    item: (id) => items.get(id) ?? null,
    app: (slug) => (slug ? apps.get(slug) ?? null : null),
    slideshow: (id) => slideshows.get(id) ?? null,
    hook: (id) => hooks.get(id) ?? null,
  };
}

const abs = (siteUrl: string, path: string) => `${siteUrl}${path}`;

// Mapping ----------------------------------------------------------------------------

export function itemSummary(item: LibraryItem, catalog: Catalog, siteUrl: string): ItemSummary {
  const summary: ItemSummary = {
    id: item.id,
    url: abs(siteUrl, routes.item(item.id)),
    app: item.app,
    appSlug: item.appSlug,
    kind: item.kind,
    platform: item.platform,
    format: item.format,
    duration: item.duration,
    publishedAt: item.publishedAt,
    hook: item.hook,
    caption: item.caption,
    hasBreakdown: hasBreakdown(catalog.itemNotes[item.id] || EMPTY_ANALYSIS),
  };
  if (item.advertiser) summary.advertiser = item.advertiser;
  if (hasMediaVariant(item, "thumb")) summary.thumbnailUrl = abs(siteUrl, mediaPath(item.id, "thumb"));
  return summary;
}

/** The breakdown, with catalog names mapped to MCP names; null when none was written. */
export function itemBreakdown(analysis: AdAnalysis | undefined, includeTranscript: boolean): ItemDetail["breakdown"] {
  const a = analysis || EMPTY_ANALYSIS;
  if (!hasBreakdown(a)) return null;
  return {
    specs: a.specs,
    whyItWorks: { summary: a.why.summary, points: [...a.why.points] },
    // `short` (a phone-only label) and `hookAccent` (a display detail) are dropped.
    structure: a.segments.map((s) => ({ label: s.label, start: s.start, end: s.end, text: s.text })),
    ...(includeTranscript && { transcript: a.transcript.map((t) => ({ start: t.start, end: t.end, text: t.text })) }),
    note: a.note,
  };
}

export function appSummary(app: TrackedApp, siteUrl: string, following: boolean) {
  return {
    slug: app.slug,
    name: app.name,
    category: app.category,
    group: app.group,
    blurb: app.blurb,
    counts: { ads: app.counts.ads, organic: app.counts.organic, slideshows: app.counts.slideshows },
    following,
    url: abs(siteUrl, routes.app(app.slug)),
  };
}

export function slideshowSummary(show: Slideshow, siteUrl: string) {
  return {
    id: show.id,
    url: abs(siteUrl, routes.slideshow(show.id)),
    title: show.title,
    app: show.app,
    appSlug: show.appSlug,
    platform: show.platform,
    handle: show.handle,
    slideCount: show.slides.length,
    ...(show.itemId && { itemId: show.itemId }),
  };
}

export function appPatterns(index: CatalogIndex, appSlug: string | null): string[] {
  if (!appSlug) return [];
  return [...(index.catalog.appNotes[appSlug]?.patterns || [])];
}

// Search -------------------------------------------------------------------------------

export interface SearchFilters {
  query?: string;
  app_slug?: string;
  platform?: string;
  kind?: string;
  format?: string;
  published_after?: string;
  sort?: "relevance" | "newest";
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1);
}

/** How well an item matches the query words; 0 when a word is missing. */
export function scoreItem(item: LibraryItem, analysis: AdAnalysis | undefined, queryWords: string[]): number {
  if (!queryWords.length) return 1;
  // Field weights: the hook and app name matter most, the breakdown least.
  const fields: [string, number][] = [
    [item.hook, 4],
    [item.app, 4],
    [item.caption, 3],
    [`${item.format} ${item.platform} ${item.kind}`, 2],
    [item.advertiser || "", 2],
    [analysis ? `${analysis.why.summary} ${analysis.why.points.join(" ")} ${analysis.specs}` : "", 1],
  ];
  const fieldWords = fields.map(([text, weight]) => [new Set(words(text)), weight] as const);
  let score = 0;
  for (const word of queryWords) {
    let best = 0;
    for (const [set, weight] of fieldWords) {
      if (set.has(word)) best = Math.max(best, weight * 2);
      else if ([...set].some((w) => w.startsWith(word))) best = Math.max(best, weight);
    }
    if (!best) return 0;
    score += best;
  }
  return score;
}

export function searchItems(index: CatalogIndex, filters: SearchFilters): LibraryItem[] {
  const query = filters.query?.trim() || "";
  const queryWords = words(query);
  const hasFilter = Boolean(filters.app_slug || filters.platform || filters.kind || filters.format || filters.published_after);
  if (!queryWords.length && !hasFilter) {
    throw new ToolError("invalid_input", "Give a search query or at least one filter (app_slug, platform, kind, format or published_after).");
  }
  const format = filters.format?.toLowerCase();
  const scored: { item: LibraryItem; score: number }[] = [];
  for (const item of index.catalog.items) {
    if (filters.app_slug && item.appSlug !== filters.app_slug) continue;
    if (filters.platform && item.platform !== filters.platform) continue;
    if (filters.kind && item.kind !== filters.kind) continue;
    if (format && item.format.toLowerCase() !== format) continue;
    if (filters.published_after && item.publishedAt < filters.published_after) continue;
    const score = scoreItem(item, index.catalog.itemNotes[item.id], queryWords);
    if (score > 0) scored.push({ item, score });
  }
  const newest = (a: LibraryItem, b: LibraryItem) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id);
  if (filters.sort === "newest" || !queryWords.length) scored.sort((a, b) => newest(a.item, b.item));
  else scored.sort((a, b) => b.score - a.score || newest(a.item, b.item));
  return scored.map((s) => s.item);
}

export function searchPage(index: CatalogIndex, filters: SearchFilters, opts: { cursor?: string; limit: number }): Page<LibraryItem> {
  const key = queryKey({ tool: "search", ...filters, query: filters.query?.trim().toLowerCase() || "" });
  return paginate(searchItems(index, filters), { ...opts, depth: MAX_DEPTH, key });
}

// Apps ------------------------------------------------------------------------------------

export function appsPage(index: CatalogIndex, filters: { group?: string; query?: string }, opts: { cursor?: string; limit: number }): Page<TrackedApp> {
  const q = words(filters.query || "");
  const apps = index.catalog.apps.filter((a) => {
    if (filters.group && a.group.toLowerCase() !== filters.group.toLowerCase()) return false;
    if (!q.length) return true;
    const text = new Set(words(`${a.name} ${a.category} ${a.blurb}`));
    return q.every((w) => [...text].some((t) => t.startsWith(w)));
  });
  const key = queryKey({ tool: "apps", group: filters.group?.toLowerCase() || "", query: q.join(" ") });
  return paginate(apps, { ...opts, depth: MAX_APPS_DEPTH, key });
}

export function appNotes(index: CatalogIndex, app: TrackedApp) {
  const items = index.catalog.items.filter((i) => i.appSlug === app.slug);
  const profile = getAppProfile(app, items, index.catalog.appNotes[app.slug] || {});
  return { kind: profile.kind, stores: [...profile.stores], patterns: [...profile.patterns] };
}

export function appItemsPage(
  index: CatalogIndex,
  app: TrackedApp,
  filters: { kind?: string; platform?: string },
  opts: { cursor?: string; limit: number }
): Page<LibraryItem> {
  const items = index.catalog.items
    .filter((i) => i.appSlug === app.slug && (!filters.kind || i.kind === filters.kind) && (!filters.platform || i.platform === filters.platform))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id));
  const key = queryKey({ tool: "app_items", app: app.slug, kind: filters.kind || "", platform: filters.platform || "" });
  return paginate(items, { ...opts, depth: MAX_DEPTH, key });
}

export function appSlideshowsPage(index: CatalogIndex, app: TrackedApp, opts: { cursor?: string; limit: number }): Page<Slideshow> {
  const shows = index.catalog.slideshows.filter((s) => s.appSlug === app.slug);
  const key = queryKey({ tool: "app_slideshows", app: app.slug });
  return paginate(shows, { ...opts, depth: MAX_DEPTH, key });
}

/** Resolves a target app name to its stored shape, like ProjectFormModal does. */
export function targetAppFor(index: CatalogIndex, name: string, colors: readonly string[]): { name: string; initial: string; color: string } {
  const trimmed = name.trim();
  const known = index.catalog.apps.find((a) => a.name.toLowerCase() === trimmed.toLowerCase());
  if (known) return { name: known.name, initial: known.initial, color: known.color };
  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) hash = (hash * 31 + trimmed.toLowerCase().charCodeAt(i)) >>> 0;
  return { name: trimmed, initial: trimmed.charAt(0).toUpperCase(), color: colors[hash % colors.length] };
}
