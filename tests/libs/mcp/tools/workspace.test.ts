import assert from "node:assert/strict";
import { test } from "node:test";
import { ToolError } from "@/libs/mcp/errors";
import { StoreError } from "@/libs/mcp/store";
import { getCollection, listCollections, listSavedItems, saveItem } from "@/libs/mcp/tools/workspace";
import { COLLECTION, FakeStore, testContext } from "../../../helpers/mcp";

test("saved items that are no longer published show as unavailable", async () => {
  const { data } = await listSavedItems.run({}, testContext());
  assert.equal(data.items.length, 2);
  assert.deepEqual(data.items[1], { id: "gone-item", available: false });
});

test("collections never include share tokens", async () => {
  const { data } = await listCollections.run({}, testContext());
  assert.equal(data.collections[0].shared, true);
  assert.ok(!JSON.stringify(data).includes("share_token"));
  assert.ok(!JSON.stringify(data).toLowerCase().includes("token"));
});

test("get_collection lists its items, or not found", async () => {
  const { data } = await getCollection.run({ collection_id: COLLECTION }, testContext());
  assert.equal(data.items.length, 2);
  await assert.rejects(getCollection.run({ collection_id: "99999999-0000-4000-8000-000000000000" }, testContext()), (e) => e instanceof ToolError && e.code === "not_found");
});

test("save_item saves published items only, and checks the collection", async () => {
  const store = new FakeStore();
  const ctx = testContext(store);
  await saveItem.run({ item_id: "lumen-2am", collection_id: COLLECTION }, ctx);
  assert.deepEqual(store.callsTo("saveItem")[0].args, ["lumen-2am"]);
  await assert.rejects(saveItem.run({ item_id: "not-published" }, ctx), (e) => e instanceof ToolError && e.code === "not_found");
  await assert.rejects(saveItem.run({ item_id: "lumen-2am", collection_id: "99999999-0000-4000-8000-000000000000" }, ctx), (e) => e instanceof ToolError && e.code === "not_found");
});

test("database failures become a save_failed error", async () => {
  const store = new FakeStore();
  store.fail.saveItem = new StoreError("boom");
  const original = console.error;
  console.error = () => {};
  try {
    await assert.rejects(saveItem.run({ item_id: "lumen-2am" }, testContext(store)), (e) => e instanceof ToolError && e.code === "save_failed");
  } finally {
    console.error = original;
  }
});
