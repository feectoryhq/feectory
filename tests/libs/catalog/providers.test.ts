import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveCatalogProvider } from "@/libs/catalog/providers";
import { EMPTY_CATALOG } from "@/libs/catalog/types";

test("uses the demo catalog when nothing is configured", () => {
  assert.equal(resolveCatalogProvider(undefined).name, "demo");
  assert.equal(resolveCatalogProvider("").name, "demo");
  assert.equal(resolveCatalogProvider("  ").name, "demo");
});

test("picks a provider by name", async () => {
  assert.equal(resolveCatalogProvider("demo").name, "demo");
  const empty = resolveCatalogProvider("empty");
  assert.equal(empty.name, "empty");
  assert.deepEqual(await empty.getCatalog(), EMPTY_CATALOG);
});

test("rejects an unknown provider with the valid names", () => {
  assert.throws(() => resolveCatalogProvider("api"), /Unknown CATALOG_PROVIDER "api"\. Use one of: demo, empty\./);
});
