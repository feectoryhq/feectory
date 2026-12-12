// The person's saved items and collections.

import { routes } from "@/libs/dashboard/routes";
import { itemSummary, type CatalogIndex } from "../catalog-queries";
import { paginate, queryKey } from "../cursor";
import { notFound } from "../errors";
import {
  GetCollectionInput,
  GetCollectionOutput,
  ListCollectionsOutput,
  ListSavedItemsOutput,
  MAX_OWN_DEPTH,
  OwnListInput,
  SaveItemInput,
  SaveItemOutput,
} from "../schemas";
import type { CollectionRow } from "../store";
import { IDEMPOTENT_WRITE, READ_ONLY, UNTRUSTED, defineTool, reading, saving, type ToolContext } from "./types";

/** A saved ID as a summary, or `{ available: false }` once it's no longer published. */
export function ownItem(index: CatalogIndex, id: string, siteUrl: string) {
  const item = index.item(id);
  return item ? itemSummary(item, index.catalog, siteUrl) : { id, available: false as const };
}

function collectionSummary(c: CollectionRow, siteUrl: string) {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    shared: c.shared,
    itemCount: c.itemIds.length,
    updatedAt: c.updatedAt,
    url: `${siteUrl}${routes.collection(c.id)}`,
  };
}

async function ownPage(ctx: ToolContext, ids: string[], key: string, cursor: string | undefined, limit: number | undefined) {
  const index = await ctx.catalog();
  const page = paginate(ids, { cursor, limit: limit ?? 20, depth: MAX_OWN_DEPTH, key: queryKey({ tool: key }) });
  return { items: page.rows.map((id) => ownItem(index, id, ctx.siteUrl)), nextCursor: page.nextCursor, truncated: page.truncated };
}

export const listSavedItems = defineTool({
  name: "list_saved_items",
  title: "List saved items",
  description: "The person's saved Library items, newest first. Items no longer published show as { id, available: false }. " + UNTRUSTED,
  input: OwnListInput,
  output: ListSavedItemsOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const ids = await reading(() => ctx.store.savedItemIds());
    const data = await ownPage(ctx, ids, "saved", input.cursor, input.limit);
    return { summary: `${ids.length} saved ${ids.length === 1 ? "item" : "items"}.`, data };
  },
});

export const listCollections = defineTool({
  name: "list_collections",
  title: "List collections",
  description: "The person's collections with item counts. Use get_collection to see what's in one. Share links are never included.",
  input: OwnListInput,
  output: ListCollectionsOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const rows = await reading(() => ctx.store.collections());
    const page = paginate(rows, { cursor: input.cursor, limit: input.limit ?? 50, depth: MAX_OWN_DEPTH, key: queryKey({ tool: "collections" }) });
    const collections = page.rows.map((c) => collectionSummary(c, ctx.siteUrl));
    return {
      summary: `${rows.length} ${rows.length === 1 ? "collection" : "collections"}.`,
      data: { collections, nextCursor: page.nextCursor, truncated: page.truncated },
    };
  },
});

export const getCollection = defineTool({
  name: "get_collection",
  title: "Get a collection",
  description: "The items in one of the person's collections, most recently added first. " + UNTRUSTED,
  input: GetCollectionInput,
  output: GetCollectionOutput,
  annotations: READ_ONLY,
  async run(input, ctx) {
    const collection = await reading(() => ctx.store.collection(input.collection_id));
    if (!collection) throw notFound("collection");
    const data = await ownPage(ctx, collection.itemIds, `collection:${collection.id}`, input.cursor, input.limit);
    return {
      summary: `“${collection.name}”: ${collection.itemIds.length} ${collection.itemIds.length === 1 ? "item" : "items"}.`,
      data: { collection: collectionSummary(collection, ctx.siteUrl), ...data },
    };
  },
});

export const saveItem = defineTool({
  name: "save_item",
  title: "Save an item",
  description: "Save a Library item for the person, and optionally add it to one of their collections. Saving twice is harmless.",
  input: SaveItemInput,
  output: SaveItemOutput,
  annotations: IDEMPOTENT_WRITE,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const item = index.item(input.item_id);
    if (!item) throw notFound("published item");
    await saving(async () => {
      await ctx.store.saveItem(item.id);
      if (input.collection_id && !(await ctx.store.addToCollection(input.collection_id, item.id))) throw notFound("collection");
    });
    return {
      summary: input.collection_id ? `Saved “${item.hook}” and added it to the collection.` : `Saved “${item.hook}”.`,
      data: { saved: true as const, itemId: item.id, ...(input.collection_id && { collectionId: input.collection_id }), url: `${ctx.siteUrl}${routes.item(item.id)}` },
    };
  },
});
