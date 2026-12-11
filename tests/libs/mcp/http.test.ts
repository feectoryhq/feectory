// /mcp end to end with the real MCP SDK transport and fake dependencies:
// a local signing key, an in-memory store and the demo catalog.

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTPayload } from "jose";
import { getWorkspaceAccess } from "@/libs/access";
import { resolveMcpConfig } from "@/libs/mcp/config";
import { handleMcpRequest, type McpDeps } from "@/libs/mcp/http";
import { MemoryBurstLimiter, resolveLimits, DEFAULT_PER_MINUTE } from "@/libs/mcp/limits";
import { TOOLS } from "@/libs/mcp/tools";
import { StoreError } from "@/libs/mcp/store";
import { CLIENT, COLLECTION, FakeStore, PROJECT, SESSION, USER, testCatalog, testProvider } from "../../helpers/mcp";

const configResult = resolveMcpConfig({ MCP_ENABLED: "true", SITE_URL: "https://app.example.com", NEXT_PUBLIC_SUPABASE_URL: "https://ref.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" });
assert.ok(configResult.ok);
const config = configResult.config;

let privateKey: CryptoKey;
let jwks: ReturnType<typeof createLocalJWKSet>;
const quiet = { info: console.info, error: console.error, warn: console.warn };
const savedPilots = process.env.PILOT_EMAILS;

before(async () => {
  process.env.PILOT_EMAILS = "pilot@example.com";
  const pair = await generateKeyPair("ES256", { extractable: true });
  privateKey = pair.privateKey;
  jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k", alg: "ES256" }] });
  console.info = () => {};
  console.error = () => {};
  console.warn = () => {};
});
after(() => {
  Object.assign(console, quiet);
  if (savedPilots === undefined) delete process.env.PILOT_EMAILS;
  else process.env.PILOT_EMAILS = savedPilots;
});

async function token(extra: JWTPayload = {}) {
  return new SignJWT({ sub: USER, role: "authenticated", aud: ["authenticated", config.resource], client_id: CLIENT, session_id: SESSION, email: "pilot@example.com", ...extra })
    .setProtectedHeader({ alg: "ES256", kid: "k" })
    .setIssuer(config.issuer)
    .setExpirationTime("1h")
    .sign(privateKey);
}

function deps(store = new FakeStore(), overrides: Partial<McpDeps> = {}): McpDeps {
  const limits = resolveLimits({});
  return {
    config,
    limits,
    burst: new MemoryBurstLimiter(limits.perMinute),
    jwks,
    requireAudience: true,
    allowedOrigins: ["https://inspector.example"],
    tools: TOOLS,
    access: async (u) => (u.email === "pilot@example.com" ? { allowed: true } : { allowed: false, reason: "pending" }),
    storeFor: () => store,
    provider: testProvider(),
    loadCatalog: async () => testCatalog(),
    ...overrides,
  };
}

let nextId = 1;
async function rpc(method: string, params: unknown, { auth, headers = {}, d = deps() }: { auth?: string | null; headers?: Record<string, string>; d?: McpDeps } = {}) {
  const bearer = auth === undefined ? await token() : auth;
  const req = new Request("https://app.example.com/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-11-25",
      ...(bearer && { authorization: `Bearer ${bearer}` }),
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });
  return handleMcpRequest(req, d);
}

async function call(name: string, args: unknown, d = deps()) {
  const res = await rpc("tools/call", { name, arguments: args }, { d });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { result: { isError?: boolean; structuredContent?: Record<string, unknown>; content: { text: string }[] } };
  return body.result;
}

test("no token: 401 with the resource metadata challenge", async () => {
  const res = await rpc("tools/list", {}, { auth: null });
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("www-authenticate"), `Bearer resource_metadata="${config.resourceMetadataUrl}"`);
});

test("a browser session token (no client_id) is not accepted", async () => {
  const res = await rpc("tools/list", {}, { auth: await token({ client_id: undefined }) });
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate")!, /invalid_token/);
});

test("browser origins must be allowed; others get 403", async () => {
  assert.equal((await rpc("tools/list", {}, { headers: { origin: "https://evil.example" } })).status, 403);
  const ok = await rpc("tools/list", {}, { headers: { origin: "https://inspector.example" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://inspector.example");
  const preflight = await handleMcpRequest(new Request("https://app.example.com/mcp", { method: "OPTIONS", headers: { origin: "https://inspector.example" } }), deps());
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("access-control-allow-headers")!, /mcp-protocol-version/);
});

test("GET and DELETE are not supported", async () => {
  for (const method of ["GET", "DELETE"]) {
    const res = await handleMcpRequest(new Request("https://app.example.com/mcp", { method }), deps());
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("allow"), "POST, OPTIONS");
  }
});

test("an account without workspace access gets 403", async () => {
  const res = await rpc("tools/list", {}, { auth: await token({ email: "someone@example.com" }) });
  assert.equal(res.status, 403);
  assert.equal(((await res.json()) as { error: string }).error, "access_denied");
});

test("too many requests without a valid token from one IP get 429", async () => {
  const d = deps(new FakeStore(), { burst: new MemoryBurstLimiter({ ...DEFAULT_PER_MINUTE, ip: 1 }) });
  const headers = { "cf-connecting-ip": "203.0.113.9" };
  assert.equal((await rpc("tools/list", {}, { auth: null, headers, d })).status, 401);
  const res = await rpc("tools/list", {}, { auth: null, headers, d });
  assert.equal(res.status, 429);
  assert.equal(res.headers.get("retry-after"), "60");
});

test("malformed JSON and batches are rejected", async () => {
  const res = await handleMcpRequest(
    new Request("https://app.example.com/mcp", { method: "POST", headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" }, body: "{oops" }),
    deps()
  );
  assert.equal(res.status, 400);
  assert.equal(((await res.json()) as { error: { code: number } }).error.code, -32700);
  const batch = await handleMcpRequest(
    new Request("https://app.example.com/mcp", { method: "POST", headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" }, body: "[]" }),
    deps()
  );
  assert.equal(batch.status, 400);
});

test("initialize, then list tools with annotations and schemas", async () => {
  const init = await rpc("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  assert.equal(init.status, 200);
  const initBody = (await init.json()) as { result: { serverInfo: { name: string }; instructions: string } };
  assert.equal(initBody.result.serverInfo.name, "feectory");
  assert.match(initBody.result.instructions, /third-party content/);

  const list = await rpc("tools/list", {});
  const { result } = (await list.json()) as { result: { tools: { name: string; annotations: Record<string, boolean>; inputSchema: object; outputSchema: object }[] } };
  assert.deepEqual(result.tools.map((t) => t.name), TOOLS.map((t) => t.name));
  for (const t of result.tools) {
    assert.ok(t.inputSchema && t.outputSchema, t.name);
    assert.equal(t.annotations.destructiveHint, false, t.name);
    assert.equal(t.annotations.openWorldHint, false, t.name);
  }
  assert.equal(result.tools.find((t) => t.name === "search_library")!.annotations.readOnlyHint, true);
  assert.equal(result.tools.find((t) => t.name === "save_hook_draft")!.annotations.readOnlyHint, false);
});

test("every tool can be called through the transport", async () => {
  const store = new FakeStore();
  const d = deps(store);
  const calls: [string, unknown][] = [
    ["search_library", { query: "2am" }],
    ["get_item", { item_id: "hosted-1", include_media: true }],
    ["list_apps", {}],
    ["list_app_items", { app_slug: "lumen" }],
    ["get_slideshow", { slideshow_id: testCatalog().slideshows[0].id }],
    ["list_saved_items", {}],
    ["list_collections", {}],
    ["get_collection", { collection_id: COLLECTION }],
    ["list_projects", {}],
    ["get_project", { project_id: PROJECT }],
    ["save_item", { item_id: "lumen-2am" }],
    ["create_project", { name: "New" }],
    ["update_project_brief", { project_id: PROJECT, brief: { goal: "x" } }],
    ["add_project_references", { project_id: PROJECT, item_ids: ["lumen-2am"] }],
    ["save_hook_draft", { project_id: PROJECT, hooks: [{ text: "x" }] }],
    ["save_script_draft", { project_id: PROJECT, title: "S", sections: [{ label: "Hook" }] }],
    ["save_slideshow_draft", { project_id: PROJECT, title: "C", platform: "TikTok", slides: [{ text: "x" }] }],
    ["search", { query: "2am" }],
    ["fetch", { id: "lumen-2am" }],
  ];
  for (const [name, args] of calls) {
    const result = await call(name, args, d);
    assert.notEqual(result.isError, true, `${name}: ${result.content?.[0]?.text}`);
    assert.ok(result.structuredContent, name);
    assert.ok(result.content[0].text.includes("{"), `${name} has a text fallback with the JSON`);
  }
  const begins = store.callsTo("beginCall").map((c) => (c.args[0] as { classes: string[] }).classes);
  assert.equal(begins.length, calls.length, "each tool call takes quota once");
  assert.deepEqual(begins[1], ["detail", "media"]);
});

test("invalid input is a tool error the model can fix", async () => {
  const result = await call("search_library", { limit: 99 });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /limit/);
});

test("a daily quota hit is a rate_limited tool error with the reset time", async () => {
  const store = new FakeStore();
  store.begin = { allowed: false, deniedClass: "detail" };
  const result = await call("get_item", { item_id: "lumen-2am" }, deps(store));
  assert.equal(result.isError, true);
  assert.equal(result.structuredContent?.error, "rate_limited");
  assert.equal(result.structuredContent?.class, "detail");
  assert.equal(result.structuredContent?.resetsAt, "2026-12-11T00:00:00.000Z");
  assert.match(result.content[0].text, /item details \(300\)/);
});

test("a burst over the per-minute limit is a rate_limited tool error", async () => {
  const store = new FakeStore();
  const d = deps(store, { burst: new MemoryBurstLimiter({ ...DEFAULT_PER_MINUTE, write: 1 }) });
  assert.notEqual((await call("save_item", { item_id: "lumen-2am" }, d)).isError, true);
  const second = await call("save_item", { item_id: "lumen-2am" }, d);
  assert.equal(second.structuredContent?.error, "rate_limited");
  assert.equal(store.callsTo("beginCall").length, 1, "the database isn't asked once the burst is used");
});

test("a revoked connection gets 401 on its next call", async () => {
  const store = new FakeStore();
  store.begin = { sessionActive: false };
  const res = await rpc("tools/call", { name: "list_projects", arguments: {} }, { d: deps(store) });
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate")!, /revoked/);
  assert.equal(store.callsTo("projects").length, 0, "the tool never ran");
});

test("a catalog outage is a tool error, not a crash", async () => {
  const result = await call("search_library", { query: "x" }, deps(new FakeStore(), { loadCatalog: () => Promise.reject(new Error("down")) }));
  assert.equal(result.structuredContent?.error, "catalog_unavailable");
});

// Billing: with Stripe on, people outside the pilot lists need a working plan.
// The plan is read through the store (the service role), never with the OAuth token.
function billingDeps(store: FakeStore, billingEnabled: boolean) {
  return deps(store, { access: (u) => getWorkspaceAccess({ user: u, billingEnabled, loadStatus: () => store.subscriptionStatus() }) });
}

test("with billing on, a customer without a working plan gets 403 subscription_required", async () => {
  for (const status of ["canceled", "unpaid", null]) {
    const store = new FakeStore();
    store.status = status;
    const res = await rpc("tools/list", {}, { auth: await token({ email: "customer@example.com" }), d: billingDeps(store, true) });
    assert.equal(res.status, 403, String(status));
    const body = (await res.json()) as { error: string; reason: string; billingUrl: string; message: string };
    assert.equal(body.reason, "subscription_required");
    assert.equal(body.billingUrl, "https://app.example.com/billing");
    assert.match(body.message, /active plan/);
  }
});

test("with billing on, trialing, active and past_due customers can use /mcp", async () => {
  for (const status of ["trialing", "active", "past_due"]) {
    const store = new FakeStore();
    store.status = status;
    const res = await rpc("tools/list", {}, { auth: await token({ email: "customer@example.com" }), d: billingDeps(store, true) });
    assert.equal(res.status, 200, status);
    assert.equal(store.callsTo("subscriptionStatus").length, 1);
  }
});

test("pilot users skip the plan check; with billing off nothing changes", async () => {
  const store = new FakeStore();
  assert.equal((await rpc("tools/list", {}, { d: billingDeps(store, true) })).status, 200);
  assert.equal(store.callsTo("subscriptionStatus").length, 0);
  store.status = "active";
  const off = await rpc("tools/list", {}, { auth: await token({ email: "customer@example.com" }), d: billingDeps(store, false) });
  assert.equal(off.status, 403);
  assert.equal(((await off.json()) as { reason: string }).reason, "pending");
  assert.equal(store.callsTo("subscriptionStatus").length, 0);
});

test("if the plan can't be read, /mcp fails closed with 503", async () => {
  const store = new FakeStore();
  store.fail.subscriptionStatus = new StoreError("down");
  const res = await rpc("tools/list", {}, { auth: await token({ email: "customer@example.com" }), d: billingDeps(store, true) });
  assert.equal(res.status, 503);
});
