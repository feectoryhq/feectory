import assert from "node:assert/strict";
import { test } from "node:test";
import { assistantSetups, summarizeUsage, usageLine, utcDay, type UsageRow } from "@/libs/dashboard/mcp-setup";

const URL = "https://app.example.com/mcp";

test("every assistant has steps, and the server URL is filled in", () => {
  const setups = assistantSetups(URL);
  assert.deepEqual(setups.map((s) => s.id), ["claude", "claude-code", "chatgpt", "codex", "gemini"]);
  for (const s of setups) {
    assert.ok(s.steps.length >= 2, s.id);
    assert.ok(JSON.stringify(s).includes(URL), `${s.id} mentions the URL`);
    assert.ok(!JSON.stringify(s).includes("[YOUR"), s.id);
  }
  assert.equal(setups.find((s) => s.id === "claude-code")!.steps[0].code, `claude mcp add --transport http feectory ${URL}`);
  assert.deepEqual(JSON.parse(setups.find((s) => s.id === "gemini")!.steps[0].code!), { mcpServers: { feectory: { httpUrl: URL } } });
});

test("usage sums today's calls per client and per class", () => {
  const rows: UsageRow[] = [
    { client_id: "a", class: "read", day: "2026-12-10", count: 3, last_used_at: "2026-12-10T10:00:00Z" },
    { client_id: "a", class: "detail", day: "2026-12-10", count: 2, last_used_at: "2026-12-10T11:00:00Z" },
    { client_id: "a", class: "media", day: "2026-12-10", count: 2, last_used_at: "2026-12-10T11:00:00Z" },
    { client_id: "b", class: "write", day: "2026-12-09", count: 5, last_used_at: "2026-12-09T08:00:00Z" },
  ];
  const { clients, totals } = summarizeUsage(rows, "2026-12-10");
  assert.deepEqual(clients.a, { callsToday: 5, lastUsedAt: "2026-12-10T11:00:00Z" }, "media rides along with detail calls");
  assert.deepEqual(clients.b, { callsToday: 0, lastUsedAt: "2026-12-09T08:00:00Z" });
  assert.deepEqual(totals, { read: 3, detail: 2, media: 2, write: 0 });
});

test("usage lines read naturally", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  assert.equal(usageLine(undefined, now), "Not used yet");
  assert.equal(usageLine({ callsToday: 41, lastUsedAt: "2026-12-10T10:00:00Z" }, now), "Last used 2 h ago · 41 calls today");
  assert.equal(usageLine({ callsToday: 0, lastUsedAt: "2026-12-07T12:00:00Z" }, now), "Last used 3 d ago");
  assert.equal(utcDay(new Date("2026-12-10T23:30:00-05:00")), "2026-12-11");
});
