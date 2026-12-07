// OpenNext settings for the Cloudflare Workers build (see wrangler.jsonc).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

export default defineCloudflareConfig({
  // The catalog fetch is cached for 60 seconds and tagged "catalog".
  incrementalCache: r2IncrementalCache,
  // Refreshes stale cached fetches in the background.
  queue: doQueue,
  // /admin calls revalidateTag("catalog") after every change.
  tagCache: d1NextTagCache,
});
