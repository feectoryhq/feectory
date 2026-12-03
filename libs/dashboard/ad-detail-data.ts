// Per-item analysis for the Ad detail page: structure by seconds, transcript
// lines, "why it works" notes and the accent phrase of the hook. Hand-written
// entries are keyed by item id; every other item gets a generated fallback
// from its format, platform and length (see getAdDetail).

import type { TimelineSegment } from "@/components/dashboard/Timeline";
import type { LibraryItem } from "@/types/dashboard";

export interface TranscriptLine {
  start: number;
  end: number;
  text: string;
}

export interface AdAnalysis {
  /** Phrase of the hook set in the accent font; "" for none. */
  hookAccent: string;
  specs: string;
  why: { summary: string; points: string[] };
  segments: TimelineSegment[];
  transcript: TranscriptLine[];
  note: string;
}

export interface AdDetail extends AdAnalysis {
  /** Total length in seconds. */
  duration: number;
  /** Slide count for carousels, null for videos. */
  slides: number | null;
}

// Times are in seconds. `short` is the compact row text used on phones.
const DETAILS: Record<string, AdAnalysis> = {
  "lumen-2am": {
    hookAccent: "one change",
    specs: "1080×1920 · Captions on",
    why: {
      summary:
        "Opens on a moment the viewer recognises instantly, then promises a single fix instead of a whole system. The app only appears once the problem has landed.",
      points: [
        "Specific, relatable time stamp in the first second (“2am”).",
        "“One change” lowers the effort the viewer expects.",
        "Product reveal waits until 0:08, so it reads as a solution, not an ad.",
      ],
    },
    segments: [
      { label: "Hook", start: 0, end: 3, text: "Face to camera in bed, phone glow, on-screen line.", short: "Face to camera in bed, phone glow." },
      { label: "Problem", start: 3, end: 8, text: "Quick cuts of late-night scrolling and morning alarm.", short: "Late-night scrolling, morning alarm." },
      { label: "Demo", start: 8, end: 19, text: "Screen recording of the wind-down timer, voiceover continues.", short: "Wind-down timer screen recording." },
      { label: "CTA", start: 19, end: 24, text: "“Try it tonight” with app store end card.", short: "“Try it tonight” end card." },
    ],
    transcript: [
      { start: 0.5, end: 3, text: "okay this is embarrassing…" },
      { start: 3, end: 6, text: "I was on my phone until 2am. Every night." },
      { start: 6, end: 9.5, text: "so I tried one thing before bed…" },
      { start: 9.5, end: 14, text: "it dims everything at 11 and starts a wind-down" },
      { start: 14, end: 19, text: "week two, I'm asleep before midnight" },
      { start: 19, end: 24, text: "try it tonight. seriously." },
    ],
    note: "Test this opener with our own sleep-score screen at 0:08. Keep the bedside lighting.",
  },
  "pocketly-pov": {
    hookAccent: "without fear",
    specs: "1080×1920 · Captions on",
    why: {
      summary:
        "A POV caption puts the viewer inside a feeling they already know, then flips it. The skit carries the message, so the app can stay in the background until the payoff.",
      points: [
        "“POV” framing makes the viewer the main character from frame one.",
        "Names an emotion (fear) instead of a feature.",
        "The balance screen is the punchline, not the pitch.",
      ],
    },
    segments: [
      { label: "Hook", start: 0, end: 2, text: "POV caption over a hand hovering above the bank app.", short: "POV caption, hand over the app." },
      { label: "Setup", start: 2, end: 7, text: "Flashback: wincing at notifications, hiding the phone.", short: "Flashback to money anxiety." },
      { label: "Payoff", start: 7, end: 14, text: "Opens the app calmly, budget summary fills the screen.", short: "Calm open, budget summary." },
      { label: "CTA", start: 14, end: 18, text: "“Link in bio” with a 30-day free trial card.", short: "Free trial end card." },
    ],
    transcript: [
      { start: 2, end: 7, text: "me every payday, pretending I didn't see that" },
      { start: 7, end: 14, text: "now I actually know where it all goes" },
      { start: 14, end: 18, text: "free for 30 days, link in bio" },
    ],
    note: "",
  },
  "fitloop-trainer": {
    hookAccent: "tried this instead",
    specs: "1080×1920 · Captions on",
    why: {
      summary:
        "A small personal setback becomes the reason to try the app. The creator stays the hero, and the app is framed as the replacement coach rather than a product.",
      points: [
        "Conflict in the first line (“my trainer quit”) creates a reason to keep watching.",
        "Real workout footage carries most of the runtime.",
        "In-app coaching cues are shown, not described.",
      ],
    },
    segments: [
      { label: "Hook", start: 0, end: 3, text: "Creator in the gym, text: “my trainer quit”.", short: "Creator in the gym, on-screen line." },
      { label: "Problem", start: 3, end: 9, text: "Wandering between machines with no plan.", short: "No plan between machines." },
      { label: "Demo", start: 9, end: 25, text: "Workout with the app's audio cues and rep counter overlaid.", short: "Workout with in-app coaching." },
      { label: "CTA", start: 25, end: 31, text: "Progress screen and “your coach is in your pocket”.", short: "Progress screen end card." },
    ],
    transcript: [
      { start: 0.5, end: 3, text: "my trainer just quit on me" },
      { start: 3, end: 9, text: "so I had zero idea what to do today" },
      { start: 9, end: 17, text: "this thing literally counts my reps" },
      { start: 17, end: 25, text: "and tells me when to rest" },
      { start: 25, end: 31, text: "honestly? better than paying $80 a session" },
    ],
    note: "",
  },
};

// Segment templates per format: [label, share of runtime, row text, short text].
type SegmentTemplate = [label: string, share: number, text: string, short: string];

const TEMPLATES: Record<string, SegmentTemplate[]> = {
  UGC: [
    ["Hook", 0.125, "Creator to camera with the on-screen line.", "Creator to camera, on-screen line."],
    ["Problem", 0.2, "Sets up the everyday frustration the app solves.", "The everyday frustration."],
    ["Demo", 0.46, "The app in use while the voiceover continues.", "The app in use."],
    ["CTA", 0.215, "Download prompt with an app store end card.", "App store end card."],
  ],
  Reels: [
    ["Hook", 0.12, "Caption-led opener over the first shot.", "Caption-led opener."],
    ["Setup", 0.28, "Short skit that builds the situation.", "Skit builds the situation."],
    ["Payoff", 0.38, "The app resolves it on screen.", "App resolves it."],
    ["CTA", 0.22, "End card with the offer.", "Offer end card."],
  ],
  "Talking head": [
    ["Hook", 0.15, "Direct-to-camera opening line.", "Direct-to-camera opener."],
    ["Story", 0.4, "Personal context, filmed in one take.", "Personal context."],
    ["Takeaway", 0.3, "The one thing to remember, with the app as the tool.", "The takeaway."],
    ["CTA", 0.15, "Soft prompt to follow or try the app.", "Soft follow prompt."],
  ],
  "Screen recording": [
    ["Hook", 0.15, "Problem stated over the first screen.", "Problem over first screen."],
    ["Problem", 0.2, "Shows the messy way of doing it today.", "The messy way today."],
    ["Walkthrough", 0.45, "Step-by-step flow inside the app.", "In-app walkthrough."],
    ["CTA", 0.2, "App icon and download prompt.", "Download prompt."],
  ],
};

const SECONDS_PER_SLIDE = 3;

function parseDuration(duration: string): { seconds: number; slides: number | null } {
  const slides = /^(\d+)\s*slides?$/i.exec(duration || "");
  if (slides) return { seconds: Number(slides[1]) * SECONDS_PER_SLIDE, slides: Number(slides[1]) };
  const clock = /^(\d+):(\d{2})$/.exec(duration || "");
  if (clock) return { seconds: Number(clock[1]) * 60 + Number(clock[2]), slides: null };
  return { seconds: 15, slides: null };
}

function carouselSegments(slides: number): TimelineSegment[] {
  const s = SECONDS_PER_SLIDE;
  if (slides <= 2) {
    return [
      { label: "Cover", start: 0, end: s, text: "Cover slide with the hook as a headline.", short: "Hook as a headline." },
      { label: "CTA", start: s, end: slides * s, text: "Closing slide with the app and a save prompt.", short: "App and save prompt." },
    ];
  }
  return [
    { label: "Cover", start: 0, end: s, text: "Cover slide with the hook as a headline.", short: "Hook as a headline." },
    { label: "List", start: s, end: (slides - 1) * s, text: `Slides 2–${slides - 1}: one point per slide, short captions.`, short: "One point per slide." },
    { label: "CTA", start: (slides - 1) * s, end: slides * s, text: "Closing slide with the app and a save prompt.", short: "App and save prompt." },
  ];
}

function templateSegments(format: string, seconds: number): TimelineSegment[] {
  const template = TEMPLATES[format] || TEMPLATES.UGC;
  let start = 0;
  return template.map(([label, share, text, short], i) => {
    const end = i === template.length - 1 ? seconds : Math.max(start + 1, Math.round(start + share * seconds));
    const seg = { label, start, end, text, short };
    start = end;
    return seg;
  });
}

function accentOf(hook: string): string {
  const words = (hook || "").trim().split(/\s+/);
  return words.length > 3 ? words.slice(-2).join(" ") : "";
}

function formatClock(s: number): string {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function generated(item: LibraryItem, seconds: number, slides: number | null): AdAnalysis {
  const segments = slides ? carouselSegments(slides) : templateSegments(item.format, seconds);
  const reveal = segments[Math.min(2, segments.length - 1)];
  const isOrganic = item.kind === "Organic";
  return {
    hookAccent: accentOf(item.hook),
    specs: slides ? `1080×1350 · ${slides} slides` : "1080×1920 · Captions on",
    why: {
      summary: isOrganic
        ? `Reads like a native ${item.platform} post first and an app post second. The hook earns the view, and the app shows up as part of the creator's routine.`
        : `Leads with the viewer's problem rather than the product. The ${item.format.toLowerCase()} format keeps it native to ${item.platform}, so it doesn't feel like an ad until the end.`,
      points: [
        `The hook lands in the first second: “${item.hook}”.`,
        slides ? "One idea per slide keeps the swipe-through rate high." : `${item.format} keeps it native to ${item.platform}.`,
        slides
          ? `The app appears on the last slide, after ${slides - 1} slides of value.`
          : `The app is revealed at ${formatClock(reveal.start)}, after the problem has landed.`,
      ],
    },
    segments,
    transcript: [],
    note: "",
  };
}

// Full detail for an item, hand-written when available, generated otherwise.
export function getAdDetail(item: LibraryItem): AdDetail {
  const { seconds, slides } = parseDuration(item.duration);
  const base = generated(item, seconds, slides);
  const own = DETAILS[item.id];
  const detail = own ? { ...base, ...own, why: own.why || base.why } : base;
  const duration = Math.max(seconds, ...detail.segments.map((s) => s.end));
  return { ...detail, duration, slides };
}
