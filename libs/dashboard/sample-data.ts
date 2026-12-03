// Sample data for the new workspace dashboard. App names and content are
// placeholders from the design handoff until real sources are connected.

import type { ItemKind, LibraryItem, Platform, ProjectStatus, TrackedApp } from "@/types/dashboard";

export const PLATFORMS: Platform[] = ["TikTok", "Instagram", "Meta", "YouTube"];
export const KINDS: ItemKind[] = ["Ad", "Organic"];

export const APPS: TrackedApp[] = [
  { slug: "lumen", name: "Lumen", initial: "L", color: "#3F4E63", category: "Health · Sleep", group: "Health", blurb: "Late-night UGC confessions and slow product reveals.", counts: { ads: 21, organic: 11, slideshows: 4 }, following: true, thumbs: ["#3F4E63", "#5A4763", "#2F3B4D", "#46566C"] },
  { slug: "pocketly", name: "Pocketly", initial: "P", color: "#4F5D4A", category: "Finance · Budgeting", group: "Finance", blurb: "POV skits about money anxiety, mostly on Reels.", counts: { ads: 14, organic: 9, slideshows: 6 }, following: false, thumbs: ["#4F5D4A", "#68765F", "#3B4637", "#2F4A47"] },
  { slug: "fitloop", name: "Fitloop", initial: "F", color: "#6B4E46", category: "Fitness · Training", group: "Fitness", blurb: "Creator-led workouts with the app as the coach.", counts: { ads: 18, organic: 15, slideshows: 2 }, following: true, thumbs: ["#6B4E46", "#82645B", "#4E3833", "#6A5A3E"] },
  { slug: "wordly", name: "Wordly", initial: "W", color: "#5A4763", category: "Education · Languages", group: "Education", blurb: "Day-count series that build a following over weeks.", counts: { ads: 9, organic: 22, slideshows: 7 }, following: false, thumbs: ["#5A4763", "#73607C", "#45364D", "#3B3F52"] },
  { slug: "plately", name: "Plately", initial: "P", color: "#2F4A47", category: "Food · Meal planning", group: "Lifestyle", blurb: "Budget grocery carousels that save extremely well.", counts: { ads: 6, organic: 17, slideshows: 12 }, following: false, thumbs: ["#2F4A47", "#4A6461", "#253B39", "#4F5D4A"] },
  { slug: "cadence", name: "Cadence", initial: "C", color: "#3B3F52", category: "Productivity · Habits", group: "Productivity", blurb: "Talking-head routines filmed at the same desk every time.", counts: { ads: 12, organic: 10, slideshows: 5 }, following: true, thumbs: ["#3B3F52", "#555A6E", "#2C2F3E", "#454A55"] },
  { slug: "glowday", name: "Glowday", initial: "G", color: "#6A5A3E", category: "Beauty · Skincare", group: "Lifestyle", blurb: "30-day challenges with weekly check-in videos.", counts: { ads: 16, organic: 13, slideshows: 8 }, following: false, thumbs: ["#6A5A3E", "#82735A", "#4F432E", "#6B4E46"] },
  { slug: "snapnote", name: "Snapnote", initial: "S", color: "#454A55", category: "Productivity · Notes", group: "Productivity", blurb: "Fast screen recordings with one problem per video.", counts: { ads: 11, organic: 4, slideshows: 1 }, following: false, thumbs: ["#454A55", "#5D626E", "#33373F", "#3B3F52"] },
  { slug: "stillwater", name: "Stillwater", initial: "S", color: "#2F4A47", category: "Health · Meditation", group: "Health", blurb: "Quiet, voiceover-led ads that borrow therapy language.", counts: { ads: 8, organic: 12, slideshows: 3 }, following: false, thumbs: ["#2F4A47", "#4F5D4A", "#3D4A44", "#253B39"] },
];

export const APP_GROUPS = ["Health", "Finance", "Fitness", "Education", "Productivity", "Lifestyle"];

const appBySlug: Record<string, TrackedApp> = Object.fromEntries(APPS.map((a) => [a.slug, a]));

type ItemFields = Omit<LibraryItem, "id" | "appSlug" | "app" | "initial" | "appColor" | "kind" | "caption"> & {
  kind?: ItemKind;
  caption?: string;
};

function item(id: string, appSlug: string, fields: ItemFields): LibraryItem {
  const app = appBySlug[appSlug];
  return {
    id,
    appSlug,
    app: app.name,
    initial: app.initial,
    appColor: app.color,
    kind: "Ad",
    caption: fields.hook,
    ...fields,
  };
}

// `publishedAt` is ISO so lists can sort; `date` is the display label.
export const ITEMS: LibraryItem[] = [
  item("lumen-2am", "lumen", { bg: "#3F4E63", platform: "TikTok", format: "UGC", duration: "0:24", publishedAt: "2026-11-24", date: "Nov 24", hook: "I stopped scrolling at 2am after one change" }),
  item("pocketly-pov", "pocketly", { bg: "#4F5D4A", platform: "Instagram", format: "Reels", duration: "0:18", publishedAt: "2026-11-23", date: "Nov 23", hook: "POV: you open your bank app without fear" }),
  item("fitloop-trainer", "fitloop", { bg: "#6B4E46", platform: "TikTok", format: "UGC", duration: "0:31", publishedAt: "2026-11-22", date: "Nov 22", hook: "My trainer quit, so I tried this instead" }),
  item("wordly-day47", "wordly", { kind: "Organic", bg: "#5A4763", platform: "Meta", format: "Talking head", duration: "0:15", publishedAt: "2026-11-21", date: "Nov 21", hook: "Learning Spanish on the bus. Day 47." }),
  item("plately-week", "plately", { kind: "Organic", bg: "#2F4A47", platform: "TikTok", format: "Carousel", duration: "6 slides", publishedAt: "2026-11-20", date: "Nov 20", hook: "What I eat in a week on a student budget" }),
  item("cadence-mornings", "cadence", { kind: "Organic", bg: "#3B3F52", platform: "YouTube", format: "Talking head", duration: "0:42", publishedAt: "2026-11-19", date: "Nov 19", hook: "Three habits that fixed my mornings" }),
  item("glowday-30days", "glowday", { bg: "#6A5A3E", platform: "Instagram", format: "UGC", duration: "0:27", publishedAt: "2026-11-18", date: "Nov 18", hook: "I let an app plan my skincare for 30 days" }),
  item("snapnote-ideas", "snapnote", { bg: "#454A55", platform: "Meta", format: "Screen recording", duration: "0:12", publishedAt: "2026-11-17", date: "Nov 17", hook: "Stop losing ideas in your camera roll" }),
  item("lumen-10pm", "lumen", { kind: "Organic", bg: "#5A4763", platform: "TikTok", format: "Talking head", duration: "0:19", publishedAt: "2026-11-16", date: "Nov 16", hook: "Things I stopped doing after 10pm" }),
  item("lumen-before-bed", "lumen", { kind: "Organic", bg: "#2F3B4D", platform: "TikTok", format: "Carousel", duration: "6 slides", publishedAt: "2026-11-15", date: "Nov 15", hook: "5 things I stopped doing before bed" }),
  item("stillwater-therapist", "stillwater", { bg: "#2F4A47", platform: "Instagram", format: "Reels", duration: "0:22", publishedAt: "2026-11-14", date: "Nov 14", hook: "My therapist asked what I do before bed" }),
  item("lumen-partner", "lumen", { bg: "#46566C", platform: "Instagram", format: "UGC", duration: "0:21", publishedAt: "2026-11-13", date: "Nov 13", hook: "My partner noticed before I did" }),
  item("fitloop-rest-day", "fitloop", { bg: "#6A5A3E", platform: "TikTok", format: "UGC", duration: "0:22", publishedAt: "2026-11-12", date: "Nov 12", hook: "Rest day, but make it useful" }),
  item("lumen-bad-night", "lumen", { bg: "#3B3F52", platform: "Meta", format: "Screen recording", duration: "0:15", publishedAt: "2026-11-11", date: "Nov 11", hook: "What a bad night looks like in data" }),
  item("cadence-6am", "cadence", { bg: "#454A55", platform: "Meta", format: "Screen recording", duration: "0:14", publishedAt: "2026-11-10", date: "Nov 10", hook: "Your 6am alarm is not the problem" }),
  item("lumen-sleep-myths", "lumen", { kind: "Organic", bg: "#4C5D74", platform: "Instagram", format: "Carousel", duration: "5 slides", publishedAt: "2026-11-09", date: "Nov 9", hook: "Sleep myths I believed for years" }),
  item("stillwater-nightcap", "stillwater", { bg: "#4F5D4A", platform: "TikTok", format: "UGC", duration: "0:26", publishedAt: "2026-11-08", date: "Nov 8", hook: "Three minutes that replaced my nightcap" }),
];

export const FORMATS = [...new Set(ITEMS.map((i) => i.format))];

export const PROJECT_STATUSES: ProjectStatus[] = ["Idea", "In progress", "Published"];

export const STATUS_STYLES: Record<ProjectStatus, { bg: string; fg: string; dot: string }> = {
  Idea: { bg: "#F1F1F4", fg: "#3A3A44", dot: "#8A8A96" },
  "In progress": { bg: "#FFF4E0", fg: "#7A4A00", dot: "#D98E04" },
  Published: { bg: "#E6F6EC", fg: "#1D6B3C", dot: "#2E9E5B" },
};

export function getApp(slug: string | null | undefined): TrackedApp | null {
  if (!slug) return null;
  return appBySlug[slug] || null;
}
