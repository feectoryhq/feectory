// Demo catalog: notes for the demo apps, shown on the App page and in the Ad
// page header. Keyed by app slug from apps-and-items.ts.

import type { AppNotes } from "@/types/dashboard";

export const DEMO_APP_NOTES: Record<string, AppNotes> = {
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
