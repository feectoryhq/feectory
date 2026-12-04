import assert from "node:assert/strict";
import { test } from "node:test";
import { createApiCatalogProvider, parseApiBaseUrl, parseCatalogResponse } from "@/libs/catalog/api";

const KEY = "secret-key";

function body(overrides: Record<string, unknown> = {}) {
  return {
    version: 1,
    apps: [{ slug: "calmly", name: "Calmly" }],
    appGroups: ["Health", 3],
    items: [
      { id: "a", appSlug: "calmly", media: { type: "hosted", variants: ["video", "thumb"], width: 1, height: 2, durationSeconds: 3 } },
      { id: "b", appSlug: "calmly", media: { type: "embed", embedUrl: "https://evil.example/x" } },
      { id: 4, appSlug: "calmly" },
    ],
    slideshows: [],
    hooks: [{ id: "h" }],
    appNotes: {},
    itemNotes: {},
    ...overrides,
  };
}

function fakeFetch(handler: (url: URL, init: RequestInit) => Response) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const impl = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init: init ?? {} });
    return handler(url, init ?? {});
  }) as typeof fetch;
  return { impl, calls };
}

test("accepts https, and http only for localhost", () => {
  assert.equal(parseApiBaseUrl("https://data.example/some/path").href, "https://data.example/");
  assert.equal(parseApiBaseUrl("http://localhost:8787").href, "http://localhost:8787/");
  assert.throws(() => parseApiBaseUrl("http://data.example"), /must use https/);
  assert.throws(() => parseApiBaseUrl("https://user:pw@data.example"), /credentials/);
  assert.throws(() => parseApiBaseUrl("nope"), /valid URL/);
});

test("parses the catalog and drops malformed items and unsafe media", () => {
  const catalog = parseCatalogResponse(body());
  assert.deepEqual(catalog.appGroups, ["Health"]);
  assert.deepEqual(
    catalog.items.map((i) => [i.id, i.media?.type]),
    [
      ["a", "hosted"],
      ["b", undefined],
    ],
  );
  assert.equal(catalog.hooks.length, 1);
});

test("rejects other versions and missing fields", () => {
  assert.throws(() => parseCatalogResponse(body({ version: 2 })), /version 2 isn't supported/);
  assert.throws(() => parseCatalogResponse(body({ items: null })), /missing "items"/);
  assert.throws(() => parseCatalogResponse(body({ itemNotes: [] })), /missing "itemNotes"/);
  assert.throws(() => parseCatalogResponse([]), /other than an object/);
});

test("fetches the catalog with the key as a bearer token", async () => {
  const { impl, calls } = fakeFetch(() => Response.json(body()));
  const provider = createApiCatalogProvider({ baseUrl: "https://data.example", apiKey: KEY, fetchImpl: impl });
  const catalog = await provider.getCatalog();
  assert.equal(catalog.items.length, 2);
  assert.equal(calls[0]?.url.href, "https://data.example/v1/catalog");
  assert.equal((calls[0]?.init.headers as Record<string, string>).authorization, `Bearer ${KEY}`);
});

test("reports API errors without leaking the key", async () => {
  const failing = createApiCatalogProvider({ baseUrl: "https://data.example", apiKey: KEY, fetchImpl: fakeFetch(() => new Response("no", { status: 401 })).impl });
  await assert.rejects(failing.getCatalog(), /returned 401/);
  const offline = createApiCatalogProvider({
    baseUrl: "https://data.example",
    apiKey: KEY,
    fetchImpl: (async () => {
      throw new Error("connect ECONNREFUSED");
    }) as typeof fetch,
  });
  await assert.rejects(offline.getCatalog(), (error: Error) => {
    assert.match(error.message, /\/v1\/catalog failed: connect ECONNREFUSED/);
    assert.doesNotMatch(error.message, new RegExp(KEY));
    return true;
  });
});

test("gets signed media links, and null when the file isn't served", async () => {
  const { impl, calls } = fakeFetch((url) =>
    url.pathname.includes("missing")
      ? new Response("{}", { status: 404 })
      : Response.json({ url: "https://data.example/m/a/video?exp=1&sig=x", expiresAt: "2026-12-04T12:00:00.000Z" }),
  );
  const provider = createApiCatalogProvider({ baseUrl: "https://data.example", apiKey: KEY, fetchImpl: impl });
  assert.deepEqual(await provider.getMediaUrl!("a", "video"), { url: "https://data.example/m/a/video?exp=1&sig=x", expiresAt: "2026-12-04T12:00:00.000Z" });
  assert.equal(calls[0]?.url.pathname, "/v1/media/a/video");
  assert.equal(await provider.getMediaUrl!("missing", "video"), null);
});

test("refuses media links that point somewhere other than the Data API", async () => {
  const provider = createApiCatalogProvider({
    baseUrl: "https://data.example",
    apiKey: KEY,
    fetchImpl: fakeFetch(() => Response.json({ url: "https://evil.example/x", expiresAt: "2026-12-04T12:00:00.000Z" })).impl,
  });
  await assert.rejects(provider.getMediaUrl!("a", "video"), /another origin/);
});
