import assert from "node:assert/strict";
import { test } from "node:test";
import { ToolError, errorToResult, inHuman, notFound, toolErrorResult } from "@/libs/mcp/errors";

test("tool errors become isError results with a code", () => {
  const result = toolErrorResult("rate_limited", "Slow down", { class: "detail" });
  assert.equal(result.isError, true);
  assert.deepEqual(result.structuredContent, { error: "rate_limited", message: "Slow down", class: "detail" });
  assert.deepEqual(result.content, [{ type: "text", text: "Slow down" }]);
});

test("known errors keep their message; unexpected ones don't leak details", () => {
  assert.equal(errorToResult(notFound("project"), "x").structuredContent?.message, "No project with that ID.");
  const original = console.error;
  console.error = () => {};
  try {
    const result = errorToResult(new Error("connection string postgres://secret"), "x");
    assert.equal(result.structuredContent?.error, "unavailable");
    assert.ok(!JSON.stringify(result).includes("secret"));
  } finally {
    console.error = original;
  }
  assert.ok(new ToolError("invalid_input", "m") instanceof Error);
});

test("reset times read naturally", () => {
  const now = new Date("2026-12-10T19:00:00Z");
  assert.equal(inHuman(new Date("2026-12-11T00:00:00Z"), now), "in 5 h");
  assert.equal(inHuman(new Date("2026-12-10T19:12:00Z"), now), "in 12 min");
  assert.equal(inHuman(now, now), "in 1 min");
});
