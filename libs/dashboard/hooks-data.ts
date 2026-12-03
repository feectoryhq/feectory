// Sample AI-UGC hooks for the Hooks library and demo mode. Short openers
// (3 to 5 seconds) that get stitched in front of a user's app demo.

import type { Hook } from "@/types/dashboard";

export const HOOK_MOODS = ["All", "Excited", "Calm", "Surprised", "Skeptical"];

export const HOOK_LANGUAGES: { value: string; label: string }[] = [
  { value: "EN", label: "English" },
  { value: "ES", label: "Spanish" },
  { value: "FR", label: "French" },
];

type HookFields = Pick<Hook, "character" | "voice" | "bg" | "secs" | "line" | "tags" | "mood">;

function hook(id: string, fields: HookFields): Hook {
  const [tone, language] = fields.voice.split(" · ");
  return {
    id,
    initial: fields.character.charAt(0).toUpperCase(),
    duration: `0:${String(fields.secs).padStart(2, "0")}`,
    tone,
    language,
    ...fields,
  };
}

export const HOOKS: Hook[] = [
  hook("maya-found", { character: "Maya", voice: "Warm · EN", bg: "#4A4458", secs: 4, line: "Okay, I need to show you what I found", tags: ["Discovery", "Excited"], mood: "Excited" }),
  hook("leo-sleep", { character: "Leo", voice: "Calm · EN", bg: "#3D4A44", secs: 3, line: "Nobody told me this about sleep", tags: ["Secret", "Calm"], mood: "Calm" }),
  hook("ana-gratis", { character: "Ana", voice: "Bright · ES", bg: "#5B4638", secs: 3, line: "Espera, ¿esto es gratis?", tags: ["Surprise", "Spanish"], mood: "Surprised" }),
  hook("jordan-today-years", { character: "Jordan", voice: "Dry · EN", bg: "#3A4254", secs: 4, line: "I was today years old when I found this", tags: ["Relatable", "Humor"], mood: "Surprised" }),
  hook("priya-stop", { character: "Priya", voice: "Direct · EN", bg: "#4E3F4F", secs: 3, line: "Stop doing this every morning", tags: ["Warning", "Direct"], mood: "Skeptical" }),
  hook("sam-pov", { character: "Sam", voice: "Upbeat · EN", bg: "#3F4A3A", secs: 4, line: "POV: your phone finally helps", tags: ["POV", "Excited"], mood: "Excited" }),
  hook("chloe-7-days", { character: "Chloé", voice: "Soft · FR", bg: "#5A4A4A", secs: 5, line: "J’ai testé pendant 7 jours", tags: ["Challenge", "French"], mood: "Calm" }),
  hook("marcus-three-apps", { character: "Marcus", voice: "Calm · EN", bg: "#353C4A", secs: 4, line: "This replaced three apps for me", tags: ["Comparison", "Calm"], mood: "Calm" }),
  hook("yuki-wait", { character: "Yuki", voice: "Bright · EN", bg: "#4A3E52", secs: 3, line: "Wait for the end", tags: ["Curiosity", "Short"], mood: "Excited" }),
  hook("ben-believe", { character: "Ben", voice: "Dry · EN", bg: "#46473C", secs: 4, line: "I didn’t believe it either", tags: ["Skeptic", "Proof"], mood: "Skeptical" }),
];

// The hook demo mode opens on when nothing has been picked yet.
export const DEFAULT_HOOK_ID = "leo-sleep";

const hookById: Record<string, Hook> = Object.fromEntries(HOOKS.map((h) => [h.id, h]));

export function getHook(id: string): Hook | null {
  return hookById[id] || null;
}
