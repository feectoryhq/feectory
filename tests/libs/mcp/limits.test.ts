import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoryBurstLimiter, PlatformBurstLimiter, bindingsFrom, classesForCall, resolveLimits, DEFAULT_PER_DAY, DEFAULT_PER_MINUTE } from "@/libs/mcp/limits";
import { TOOLS } from "@/libs/mcp/tools";

test("every tool has a quota class; get_item with media uses two", () => {
  for (const tool of TOOLS) assert.notDeepEqual(classesForCall(tool.name, {}), [], tool.name);
  assert.deepEqual(classesForCall("search_library", {}), ["read"]);
  assert.deepEqual(classesForCall("get_item", { include_media: false }), ["detail"]);
  assert.deepEqual(classesForCall("get_item", { include_media: true }), ["detail", "media"]);
  assert.deepEqual(classesForCall("save_slideshow_draft", {}), ["write"]);
  assert.deepEqual(classesForCall("nope", {}), []);
});

test("reads limits from the environment, ignoring bad values", () => {
  assert.deepEqual(resolveLimits({}), { perMinute: DEFAULT_PER_MINUTE, perDay: DEFAULT_PER_DAY, burstEnabled: true });
  const limits = resolveLimits({ MCP_LIMIT_DETAIL_PER_DAY: "5", MCP_LIMIT_READ_PER_DAY: "-1", MCP_LIMIT_IP_PER_MINUTE: "0", MCP_BURST_LIMITS: "off" });
  assert.equal(limits.perDay.detail, 5);
  assert.equal(limits.perDay.read, DEFAULT_PER_DAY.read);
  assert.equal(limits.perMinute.ip, 0);
  assert.equal(limits.burstEnabled, false);
});

test("the in-memory bucket allows the burst, then refills over a minute", async () => {
  let now = 0;
  const limiter = new MemoryBurstLimiter({ ...DEFAULT_PER_MINUTE, write: 2 }, 100, () => now);
  assert.equal(await limiter.allow("write", "u"), true);
  assert.equal(await limiter.allow("write", "u"), true);
  assert.equal(await limiter.allow("write", "u"), false);
  assert.equal(await limiter.allow("write", "other"), true, "keys are separate");
  now += 30_000;
  assert.equal(await limiter.allow("write", "u"), true, "half a minute refills one");
});

test("the in-memory bucket forgets the least recently used keys past its bound", async () => {
  const limiter = new MemoryBurstLimiter({ ...DEFAULT_PER_MINUTE, read: 1 }, 2, () => 0);
  await limiter.allow("read", "a");
  await limiter.allow("read", "b");
  await limiter.allow("read", "c");
  assert.equal(await limiter.allow("read", "a"), true, "a was evicted, so it starts full again");
});

test("each class uses its own Workers binding, falling back to memory when one is missing", async () => {
  const seen: string[] = [];
  const binding = (ok: boolean) => ({ limit: async ({ key }: { key: string }) => (seen.push(key), { success: ok }) });
  const bindings = bindingsFrom({ MCP_RL_READ: binding(true), MCP_RL_DETAIL: binding(false), OTHER: 1 });
  assert.deepEqual(Object.keys(bindings).sort(), ["detail", "read"]);
  const fallback = new MemoryBurstLimiter({ ...DEFAULT_PER_MINUTE, write: 0 }, 10, () => 0);
  const limiter = new PlatformBurstLimiter(bindings, fallback, true);
  assert.equal(await limiter.allow("read", "u"), true);
  assert.equal(await limiter.allow("detail", "u"), false);
  assert.deepEqual(seen, ["read:u", "detail:u"]);
  assert.equal(await limiter.allow("write", "u"), true, "no binding: the memory limiter (0 = unlimited)");
});

test("a failing binding doesn't block calls (the daily quota still applies)", async () => {
  const limiter = new PlatformBurstLimiter({ read: { limit: async () => Promise.reject(new Error("down")) } }, null, true);
  assert.equal(await limiter.allow("read", "u"), true);
});
