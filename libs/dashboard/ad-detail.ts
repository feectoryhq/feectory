// Length details for the Ad page, and the full detail built from an item and
// its curated breakdown. Items without a breakdown (for example links pasted
// with "Add link") get an empty one, so the page never shows made-up analysis.

import type { AdAnalysis, AdDetail, LibraryItem } from "@/types/dashboard";

/** Seconds of playback given to each slide of a carousel. */
export const SECONDS_PER_SLIDE = 3;

/** Parses an item's duration label ("0:24" or "6 slides"); unknown labels count as 15 seconds. */
export function parseDuration(duration: string): { seconds: number; slides: number | null } {
  const slides = /^(\d+)\s*slides?$/i.exec(duration || "");
  if (slides) return { seconds: Number(slides[1]) * SECONDS_PER_SLIDE, slides: Number(slides[1]) };
  const clock = /^(\d+):(\d{2})$/.exec(duration || "");
  if (clock) return { seconds: Number(clock[1]) * 60 + Number(clock[2]), slides: null };
  return { seconds: 15, slides: null };
}

export const EMPTY_ANALYSIS: AdAnalysis = {
  hookAccent: "",
  specs: "",
  why: { summary: "", points: [] },
  segments: [],
  transcript: [],
  note: "",
};

/** True when the catalog has no written breakdown for an item. */
export function hasBreakdown(analysis: AdAnalysis): boolean {
  return Boolean(analysis.why.summary) || analysis.why.points.length > 0 || analysis.segments.length > 0;
}

export function buildAdDetail(item: LibraryItem, analysis: AdAnalysis | undefined): AdDetail {
  const { seconds, slides } = parseDuration(item.duration);
  const own = analysis || EMPTY_ANALYSIS;
  const duration = Math.max(seconds, ...own.segments.map((s) => s.end));
  return { ...own, duration, slides };
}
