import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AdminApiError, createAdminClient, readAdminConfig } from "@/libs/admin/client";

describe("readAdminConfig", () => {
  it("needs both the Data API URL and the admin key", () => {
    assert.equal(readAdminConfig({}), null);
    assert.equal(readAdminConfig({ CATALOG_API_URL: "https://data.example" }), null);
    assert.equal(readAdminConfig({ CATALOG_ADMIN_KEY: "k" }), null);
    assert.deepEqual(readAdminConfig({ CATALOG_API_URL: "https://data.example/path", CATALOG_ADMIN_KEY: " key " }), { baseUrl: "https://data.example", adminKey: "key" });
  });

  it("refuses plain http except on this machine", () => {
    assert.throws(() => readAdminConfig({ CATALOG_API_URL: "http://data.example", CATALOG_ADMIN_KEY: "k" }), /https/);
    assert.ok(readAdminConfig({ CATALOG_API_URL: "http://localhost:8787", CATALOG_ADMIN_KEY: "k" }));
  });
});

function fakeFetch(status: number, body: unknown, seen: { url?: string; init?: RequestInit }[] = []) {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

describe("createAdminClient", () => {
  const config = { baseUrl: "https://data.example", adminKey: "admin-key" };

  it("sends the admin key and the admin's email", async () => {
    const seen: { url?: string; init?: RequestInit }[] = [];
    const api = createAdminClient(config, "curator@example.com", fakeFetch(200, { items: [], hasMore: false }, seen));
    await api.listItems({ status: "draft", q: "2am", app: "" });
    assert.equal(seen[0]?.url, "https://data.example/admin/v1/items?status=draft&q=2am");
    const headers = seen[0]?.init?.headers as Record<string, string>;
    assert.equal(headers.authorization, "Bearer admin-key");
    assert.equal(headers["x-admin-actor"], "curator@example.com");
  });

  it("passes the Data API's message through for input errors", async () => {
    const api = createAdminClient(config, "a@b.c", fakeFetch(400, { error: "Upload the video first." }));
    await assert.rejects(api.saveItem("x", {} as never), (e: unknown) => e instanceof AdminApiError && e.status === 400 && e.message === "Upload the video first.");
  });

  it("hides auth and server details", async () => {
    for (const status of [401, 500]) {
      const api = createAdminClient(config, "a@b.c", fakeFetch(status, { error: "Unauthorized" }));
      await assert.rejects(api.listApps(), /isn't set up correctly/);
    }
  });

  it("treats a missing preview as null", async () => {
    const api = createAdminClient(config, "a@b.c", fakeFetch(404, { error: "Not found" }));
    assert.equal(await api.previewUrl("a".repeat(64), "video"), null);
  });

  it("encodes IDs in paths", async () => {
    const seen: { url?: string }[] = [];
    const api = createAdminClient(config, "a@b.c", fakeFetch(200, {}, seen));
    await api.getItem("../apps");
    assert.equal(seen[0]?.url, "https://data.example/admin/v1/items/..%2Fapps");
  });

  it("calls POST /prefill with the URL and refresh flag", async () => {
    const seen: { url?: string; init?: RequestInit }[] = [];
    const api = createAdminClient(
      config,
      "curator@example.com",
      fakeFetch(200, { provider: "scrapecreators", cached: false, canonicalUrl: "https://www.tiktok.com/@a/video/1", platform: "TikTok", transcript: [] }, seen),
    );
    const out = await api.prefillUrl({ url: "https://www.tiktok.com/@a/video/1", refresh: true });
    assert.equal(seen[0]?.url, "https://data.example/admin/v1/prefill");
    assert.equal(seen[0]?.init?.method, "POST");
    assert.equal(seen[0]?.init?.body, JSON.stringify({ url: "https://www.tiktok.com/@a/video/1", refresh: true }));
    assert.equal(out.platform, "TikTok");
  });
});
