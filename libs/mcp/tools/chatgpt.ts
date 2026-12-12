// `search` and `fetch`: the two tools some ChatGPT surfaces (deep research,
// company knowledge) call, with the fixed shapes they expect. Thin aliases of
// search_library and get_item, with the same caps and quotas.

import { z } from "zod";
import { itemBreakdown, searchPage } from "../catalog-queries";
import { notFound } from "../errors";
import { MAX_PAGE } from "../schemas";
import { READ_ONLY, UNTRUSTED, defineTool } from "./types";
import { routes } from "@/libs/dashboard/routes";

const SearchOutput = { results: z.array(z.object({ id: z.string(), title: z.string(), url: z.string() })) };
const FetchOutput = {
  id: z.string(),
  title: z.string(),
  text: z.string(),
  url: z.string(),
  metadata: z.record(z.string(), z.string()),
};

export const search = defineTool({
  name: "search",
  title: "Search Feectory",
  description: `Search Feectory's Library of ads and organic posts from consumer apps. Returns up to ${MAX_PAGE} results; use fetch for one result's breakdown. Same as search_library. ${UNTRUSTED}`,
  input: { query: z.string().trim().min(1).max(200) },
  output: SearchOutput,
  annotations: READ_ONLY,
  jsonText: true,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const page = searchPage(index, { query: input.query }, { limit: MAX_PAGE });
    const results = page.rows.map((i) => ({ id: i.id, title: `${i.app} · ${i.platform}: ${i.hook}`, url: `${ctx.siteUrl}${routes.item(i.id)}` }));
    return { summary: `${results.length} results.`, data: { results } };
  },
});

export const fetchItem = defineTool({
  name: "fetch",
  title: "Fetch a Feectory item",
  description: `One Library item by the id from search, with its breakdown as text: why it works, structure and transcript. Same as get_item. ${UNTRUSTED}`,
  input: { id: z.string().trim().min(1).max(200) },
  output: FetchOutput,
  annotations: READ_ONLY,
  jsonText: true,
  async run(input, ctx) {
    const index = await ctx.catalog();
    const item = index.item(input.id);
    if (!item) throw notFound("published item");
    const b = itemBreakdown(index.catalog.itemNotes[item.id], true);
    const lines = [`Hook: ${item.hook}`, `Caption: ${item.caption}`];
    if (b) {
      lines.push("", `Why it works: ${b.whyItWorks.summary}`, ...b.whyItWorks.points.map((p) => `- ${p}`));
      if (b.structure.length) lines.push("", "Structure:", ...b.structure.map((s) => `- ${s.label} (${s.start}–${s.end}s): ${s.text}`));
      if (b.transcript?.length) lines.push("", "Transcript:", b.transcript.map((t) => t.text).join(" "));
      if (b.note) lines.push("", `Note: ${b.note}`);
    } else {
      lines.push("", "No breakdown has been written for this item yet.");
    }
    const title = `${item.app} · ${item.platform}: ${item.hook}`;
    return {
      summary: title,
      data: {
        id: item.id,
        title,
        text: lines.join("\n"),
        url: `${ctx.siteUrl}${routes.item(item.id)}`,
        metadata: { app: item.app, platform: item.platform, kind: item.kind, format: item.format, publishedAt: item.publishedAt },
      },
    };
  },
});
