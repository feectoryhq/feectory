// Extra per-app copy for the App page and the Ad detail header: what the app
// is, where it ships, the patterns we see in its content and where it posts.
// Keyed by app slug from libs/dashboard/sample-data.ts.

import type { LibraryItem, TrackedApp } from "@/types/dashboard";

export interface PlatformCount {
  name: string;
  count: number;
}

export interface AppProfile {
  kind: string;
  stores: string[];
  patterns: string[];
  platforms: PlatformCount[];
}

const PROFILES: Record<string, Omit<AppProfile, "platforms"> & { platforms?: PlatformCount[] }> = {
  lumen: {
    kind: "Sleep tracker",
    stores: ["iOS", "Android"],
    patterns: [
      "Hooks name a time of night in the first line.",
      "Face-to-camera UGC filmed in bed, warm lamp light.",
      "The app appears late, usually after 0:08.",
      "Organic posts reuse ad hooks as list carousels.",
    ],
    platforms: [
      { name: "TikTok", count: 19 },
      { name: "Instagram", count: 11 },
      { name: "Meta", count: 6 },
    ],
  },
  pocketly: {
    kind: "Budgeting app",
    stores: ["iOS", "Android"],
    patterns: ["POV captions that name a money feeling.", "Skits run 15–20 seconds, mostly on Reels.", "The balance screen is used as the punchline."],
  },
  fitloop: {
    kind: "Workout coach",
    stores: ["iOS", "Android"],
    patterns: ["Creators film real sessions, not studio shoots.", "In-app audio cues are overlaid on the footage.", "Hooks open on a small personal setback."],
  },
  wordly: {
    kind: "Language learning",
    stores: ["iOS", "Android", "Web"],
    patterns: ["Day-count series (“Day 47”) build return viewers.", "Filmed on commutes to show it fits anywhere.", "Organic outweighs paid by more than two to one."],
  },
  plately: {
    kind: "Meal planner",
    stores: ["iOS"],
    patterns: ["Budget figures in the first slide.", "Carousels end on a full grocery list.", "Slideshows get saved more than videos."],
  },
  cadence: {
    kind: "Habit tracker",
    stores: ["iOS", "Android"],
    patterns: ["Same desk, same framing in every video.", "Routines are numbered (“three habits”).", "Screen recordings are short, under 15 seconds."],
  },
  glowday: {
    kind: "Skincare planner",
    stores: ["iOS"],
    patterns: ["30-day challenges with weekly check-ins.", "Before/after framing without medical claims.", "Creators hand control to the app (“I let an app…”)."],
  },
  snapnote: {
    kind: "Notes app",
    stores: ["iOS", "Mac"],
    patterns: ["One problem per video, solved on screen.", "No voiceover, captions carry the message.", "Ads run mainly on Meta placements."],
  },
  stillwater: {
    kind: "Meditation app",
    stores: ["iOS", "Android"],
    patterns: ["Voiceover-led, calm pacing, few cuts.", "Borrows therapy language in the hook.", "Positions the app as a replacement for a bad habit."],
  },
};

// Profile for an app, with platform counts derived from its items when no
// hand-written split exists.
export function getAppProfile(app: TrackedApp | null, items: LibraryItem[] = []): AppProfile {
  const own: Partial<AppProfile> = (app && PROFILES[app.slug]) || {};
  let platforms = own.platforms;
  if (!platforms) {
    const seen: Record<string, number> = {};
    items.forEach((i) => (seen[i.platform] = (seen[i.platform] || 0) + 1));
    const total = app ? app.counts.ads + app.counts.organic + app.counts.slideshows : 0;
    const sum = Object.values(seen).reduce((a, b) => a + b, 0) || 1;
    platforms = Object.entries(seen)
      .map(([name, n]) => ({ name, count: Math.max(1, Math.round((n / sum) * total)) }))
      .sort((a, b) => b.count - a.count);
  }
  return {
    kind: own.kind || app?.category?.split(" · ")[1] || "App",
    stores: own.stores || ["iOS", "Android"],
    patterns: own.patterns || [],
    platforms,
  };
}
