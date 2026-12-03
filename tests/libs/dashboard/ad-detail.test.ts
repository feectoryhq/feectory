import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_ANALYSIS, buildAdDetail, hasBreakdown, parseDuration } from "@/libs/dashboard/ad-detail";
import type { AdAnalysis, LibraryItem } from "@/types/dashboard";

function item(duration: string): LibraryItem {
  return {
    id: "x",
    appSlug: null,
    app: "App",
    initial: "A",
    appColor: "#000",
    kind: "Ad",
    bg: "#000",
    platform: "TikTok",
    format: "UGC",
    duration,
    publishedAt: "2026-11-01",
    date: "Nov 1",
    hook: "Hook",
    caption: "Hook",
  };
}

test("reads clock and slide durations, and falls back to 15 seconds", () => {
  assert.deepEqual(parseDuration("0:24"), { seconds: 24, slides: null });
  assert.deepEqual(parseDuration("1:05"), { seconds: 65, slides: null });
  assert.deepEqual(parseDuration("6 slides"), { seconds: 18, slides: 6 });
  assert.deepEqual(parseDuration("1 slide"), { seconds: 3, slides: 1 });
  assert.deepEqual(parseDuration("–"), { seconds: 15, slides: null });
});

test("an item without a breakdown gets an empty one, never invented text", () => {
  const detail = buildAdDetail(item("0:20"), undefined);
  assert.equal(hasBreakdown(detail), false);
  assert.deepEqual(detail.why, EMPTY_ANALYSIS.why);
  assert.deepEqual(detail.segments, []);
  assert.equal(detail.duration, 20);
  assert.equal(detail.slides, null);
});

test("a breakdown longer than the label stretches the duration", () => {
  const analysis: AdAnalysis = {
    ...EMPTY_ANALYSIS,
    why: { summary: "Works because…", points: [] },
    segments: [{ label: "Hook", start: 0, end: 30, text: "Opener" }],
  };
  const detail = buildAdDetail(item("0:24"), analysis);
  assert.equal(hasBreakdown(detail), true);
  assert.equal(detail.duration, 30);
});
