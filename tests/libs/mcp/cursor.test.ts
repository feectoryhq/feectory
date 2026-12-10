import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeCursor, encodeCursor, paginate, queryKey } from "@/libs/mcp/cursor";
import { ToolError } from "@/libs/mcp/errors";

const isInvalid = (e: unknown) => e instanceof ToolError && e.code === "invalid_cursor";
const list = Array.from({ length: 30 }, (_, i) => i);

test("query keys are stable whatever the key order", () => {
  assert.equal(queryKey({ a: 1, b: "x" }), queryKey({ b: "x", a: 1 }));
  assert.notEqual(queryKey({ a: 1 }), queryKey({ a: 2 }));
});

test("a cursor round-trips to its offset", () => {
  assert.equal(decodeCursor(encodeCursor(10, "k"), "k", 100), 10);
  assert.equal(decodeCursor(undefined, "k", 100), 0);
});

test("rejects malformed, out-of-range and foreign cursors", () => {
  assert.throws(() => decodeCursor("not-base64-json", "k", 100), isInvalid);
  assert.throws(() => decodeCursor(Buffer.from("[]").toString("base64url"), "k", 100), isInvalid);
  assert.throws(() => decodeCursor(encodeCursor(-1, "k"), "k", 100), isInvalid);
  assert.throws(() => decodeCursor(encodeCursor(1.5, "k"), "k", 100), isInvalid);
  assert.throws(() => decodeCursor(encodeCursor(100, "k"), "k", 100), isInvalid, "at the depth cap");
  assert.throws(() => decodeCursor(encodeCursor(10, "other"), "k", 100), isInvalid, "another query");
});

test("pages until the end of the list", () => {
  const first = paginate(list, { limit: 20, depth: 100, key: "k" });
  assert.deepEqual(first.rows, list.slice(0, 20));
  assert.ok(first.nextCursor);
  const second = paginate(list, { cursor: first.nextCursor!, limit: 20, depth: 100, key: "k" });
  assert.deepEqual(second.rows, list.slice(20));
  assert.equal(second.nextCursor, null);
  assert.equal(second.truncated, false);
});

test("never pages past the depth cap, and says the results were truncated", () => {
  const first = paginate(list, { limit: 20, depth: 25, key: "k" });
  const second = paginate(list, { cursor: first.nextCursor!, limit: 20, depth: 25, key: "k" });
  assert.deepEqual(second.rows, list.slice(20, 25));
  assert.equal(second.nextCursor, null);
  assert.equal(second.truncated, true);
});
