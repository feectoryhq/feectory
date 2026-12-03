import assert from "node:assert/strict";
import { test } from "node:test";
import { getAppProfile } from "@/components/dashboard/apps/app-profiles";
import type { LibraryItem, TrackedApp } from "@/types/dashboard";

const app: TrackedApp = {
  slug: "lumen",
  name: "Lumen",
  initial: "L",
  color: "#000",
  category: "Health · Sleep",
  group: "Health",
  blurb: "",
  counts: { ads: 6, organic: 3, slideshows: 1 },
  following: false,
  thumbs: [],
};

const items = (["TikTok", "TikTok", "Instagram"] as const).map(
  (platform, i) => ({ id: String(i), appSlug: "lumen", platform }) as LibraryItem,
);

test("uses curated notes when the catalog has them", () => {
  const profile = getAppProfile(app, items, { kind: "Sleep tracker", stores: ["iOS"], patterns: ["One"], platforms: [{ name: "TikTok", count: 9 }] });
  assert.deepEqual(profile, { kind: "Sleep tracker", stores: ["iOS"], patterns: ["One"], platforms: [{ name: "TikTok", count: 9 }] });
});

test("fills gaps from the app's category and items", () => {
  const profile = getAppProfile(app, items);
  assert.equal(profile.kind, "Sleep");
  assert.deepEqual(profile.patterns, []);
  // 10 posts in total, split 2:1 between TikTok and Instagram.
  assert.deepEqual(profile.platforms, [
    { name: "TikTok", count: 7 },
    { name: "Instagram", count: 3 },
  ]);
});
