import assert from "node:assert/strict";
import { test } from "node:test";
import { ToolError } from "@/libs/mcp/errors";
import { runTool } from "@/libs/mcp/server";
import { fetchItem, search } from "@/libs/mcp/tools/chatgpt";
import type { ToolDef } from "@/libs/mcp/tools/types";
import { SITE, testContext } from "../../../helpers/mcp";

test("search returns id, title and url, with the JSON alone as text", async () => {
  const result = await runTool(search as unknown as ToolDef, { query: "2am" }, testContext());
  const parsed = JSON.parse((result.content[0] as { text: string }).text) as { results: { id: string; url: string }[] };
  assert.equal(parsed.results[0].id, "lumen-2am");
  assert.equal(parsed.results[0].url, `${SITE}/dashboard/library/lumen-2am`);
  assert.deepEqual(result.structuredContent, parsed);
});

test("fetch returns the breakdown as text", async () => {
  const { data } = await fetchItem.run({ id: "lumen-2am" }, testContext());
  assert.match(data.text, /Why it works:/);
  assert.equal(data.metadata.app, "Lumen");
  await assert.rejects(fetchItem.run({ id: "gone" }, testContext()), (e) => e instanceof ToolError && e.code === "not_found");
});
