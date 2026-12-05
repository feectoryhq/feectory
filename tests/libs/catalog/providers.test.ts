import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveCatalogProvider } from "@/libs/catalog/providers";
import { EMPTY_CATALOG } from "@/libs/catalog/types";

test("uses the demo catalog when nothing is configured", () => {
  assert.equal(resolveCatalogProvider().name, "demo");
  assert.equal(resolveCatalogProvider({ CATALOG_PROVIDER: "" }).name, "demo");
  assert.equal(resolveCatalogProvider({ CATALOG_PROVIDER: "  " }).name, "demo");
});

test("picks a provider by name", async () => {
  assert.equal(resolveCatalogProvider({ CATALOG_PROVIDER: "demo" }).name, "demo");
  const empty = resolveCatalogProvider({ CATALOG_PROVIDER: "empty" });
  assert.equal(empty.name, "empty");
  assert.deepEqual(await empty.getCatalog(), EMPTY_CATALOG);
});

test("the api provider needs a URL and a key", () => {
  assert.throws(() => resolveCatalogProvider({ CATALOG_PROVIDER: "api" }), /needs CATALOG_API_URL and CATALOG_API_KEY/);
  assert.throws(() => resolveCatalogProvider({ CATALOG_PROVIDER: "api", CATALOG_API_URL: "https://data.example" }), /needs CATALOG_API_URL and CATALOG_API_KEY/);
  const api = resolveCatalogProvider({ CATALOG_PROVIDER: "api", CATALOG_API_URL: "https://data.example", CATALOG_API_KEY: "k" });
  assert.equal(api.name, "api");
});

test("rejects an unknown provider with the valid names", () => {
  assert.throws(() => resolveCatalogProvider({ CATALOG_PROVIDER: "nope" }), /Unknown CATALOG_PROVIDER "nope"\. Use one of: demo, empty, api\./);
});
