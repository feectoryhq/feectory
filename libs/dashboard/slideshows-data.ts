import { getApp } from "./sample-data";

export type SlideshowPlatform = "TikTok" | "Instagram";

/** A slide as written in the data below: [text, role, note]. */
type SlideSource = [text: string, role: string, note: string];

export interface Slide {
  text: string;
  role: string;
  note: string;
  bg: string;
}

interface SlideshowFields {
  title: string;
  appSlug: string;
  /** The matching Library item, when there is one. */
  itemId?: string;
  handle: string;
  platform: SlideshowPlatform;
  /** Cover colour, and the two cards fanned behind it. */
  c1: string;
  c2: string;
  c3: string;
  /** Background of the last slide (defaults to c1). */
  end?: string;
  slides: SlideSource[];
}

export interface Slideshow extends Omit<SlideshowFields, "slides"> {
  id: string;
  app: string;
  initial: string;
  count: number;
  slides: Slide[];
}

// Sample photo-carousel slideshows from top apps, annotated slide by slide.
// `appSlug` points at APPS in sample-data; `itemId` (when present) is the
// matching Library item, which is what collections can hold.

export const SLIDESHOW_PLATFORMS: Array<"All" | SlideshowPlatform> = ["All", "TikTok", "Instagram"];

// Alternating slide backgrounds built from the cover colour.
function shades(base: string, alt: string, last: string): (i: number, n: number) => string {
  return (i, n) => (i === 0 ? base : i === n - 1 ? last : i % 2 ? alt : base);
}

function slideshow(id: string, fields: SlideshowFields): Slideshow {
  const app = getApp(fields.appSlug);
  const bgFor = shades(fields.c1, fields.c2, fields.end || fields.c1);
  const slides = fields.slides.map(([text, role, note], i, all) => ({ text, role, note, bg: bgFor(i, all.length) }));
  return {
    id,
    app: app?.name || "App",
    initial: app?.initial || "A",
    count: slides.length,
    ...fields,
    slides,
  };
}

export const SLIDESHOWS: Slideshow[] = [
  slideshow("lumen-before-bed", {
    title: "5 things I stopped doing before bed",
    appSlug: "lumen",
    itemId: "lumen-before-bed",
    handle: "@lumen.sleep",
    platform: "TikTok",
    c1: "#3F4E63",
    c2: "#56657B",
    c3: "#7A879A",
    end: "#2F3B4D",
    slides: [
      ["5 things I stopped doing before bed", "Hook", "A numbered promise sets expectations and makes people swipe to finish the list."],
      ["1.\nChecking email after 10pm", "Point", "Short, specific habit. One idea per slide keeps the swipe rate high."],
      ["2.\nScrolling with the lights off", "Point", "Self-aware jab at the viewer, who is probably doing it right now."],
      ["3.\nCoffee after 2pm", "Point", "A familiar tip, placed in the middle to keep momentum."],
      ["4.\nFalling asleep to videos", "Point", "Sets up the app as the replacement habit on the next slide."],
      ["5.\nGuessing how I slept.\nNow I check my score.", "App reveal + CTA", "The product shows up last, framed as the habit that stuck."],
    ],
  }),
  slideshow("plately-40-week", {
    title: "My $40 grocery week",
    appSlug: "plately",
    handle: "@plately.eats",
    platform: "TikTok",
    c1: "#2F4A47",
    c2: "#4A6461",
    c3: "#71878A",
    end: "#253B39",
    slides: [
      ["My $40 grocery week", "Hook", "A hard number in the title. Budget content saves well because people want to copy it."],
      ["The receipt.\n$39.62", "Proof", "Showing the receipt early answers the “no way” comment before it is written."],
      ["Monday\nOne-pan chickpea curry", "Point", "Each day gets one meal. Easy to screenshot, easy to follow."],
      ["Tuesday\nLeftover curry wraps", "Point", "Reusing yesterday’s meal is the real budget trick, shown without saying it."],
      ["Wednesday\nEgg fried rice", "Point", "Cheap staples keep the list believable for students."],
      ["Thursday\nPasta e fagioli", "Point", "A slightly fancier name keeps the series from feeling repetitive."],
      ["Friday\nSheet-pan veg + rice", "Point", "Last cooking slide before the reveal, kept deliberately simple."],
      ["I planned all of it\nin 10 minutes", "App reveal + CTA", "The app arrives as the reason the week was easy, not as an ad."],
    ],
  }),
  slideshow("cadence-planner", {
    title: "Apps that replaced my planner",
    appSlug: "cadence",
    handle: "@cadence.app",
    platform: "Instagram",
    c1: "#3B3F52",
    c2: "#555A6E",
    c3: "#7C8093",
    end: "#2C2F3E",
    slides: [
      ["Apps that replaced my planner", "Hook", "List posts about tools travel well on Instagram, where people save for later."],
      ["My paper planner,\nabandoned by February", "Problem", "A relatable failure makes the viewer nod before any product appears."],
      ["1.\nA notes app for brain dumps", "Point", "Starting with a generic tool builds trust that this is not a pure ad."],
      ["2.\nA calendar I actually open", "Point", "Keeps the list practical and short."],
      ["3.\nCadence for daily habits", "App reveal + CTA", "The product is the last and most specific item, so it reads as the answer."],
    ],
  }),
  slideshow("wordly-month", {
    title: "Words I learned this month",
    appSlug: "wordly",
    handle: "@wordly",
    platform: "TikTok",
    c1: "#5A4763",
    c2: "#73607C",
    c3: "#94849B",
    end: "#45364D",
    slides: [
      ["Words I learned this month", "Hook", "A personal progress frame. Viewers come back for next month’s post."],
      ["Sobremesa\nTalking at the table after a meal", "Point", "A word with no English equivalent is instantly shareable."],
      ["Madrugar\nTo get up early", "Point", "Everyday words keep the list useful, not just trivia."],
      ["Estrenar\nTo use something for the first time", "Point", "Each slide has one word and one meaning, nothing else."],
      ["Friolero\nSomeone who is always cold", "Point", "A funny one in the middle gets tagged in the comments."],
      ["Aprovechar\nTo make the most of something", "Point", "Sets up the closing slide about practice."],
      ["10 minutes a day.\nDay 31.", "App reveal + CTA", "The streak is the proof, and the app is the place the streak lives."],
    ],
  }),
  slideshow("pocketly-card", {
    title: "How I paid off my card",
    appSlug: "pocketly",
    handle: "@pocketly",
    platform: "Instagram",
    c1: "#4F5D4A",
    c2: "#68765F",
    c3: "#8D9985",
    end: "#3B4637",
    slides: [
      ["How I paid off my card", "Hook", "An outcome people want, told as a personal story rather than advice."],
      ["$4,200 in January", "Problem", "A specific starting number makes the story feel real."],
      ["Step 1\nI wrote down every subscription", "Point", "Small, doable steps lower the barrier to saving the post."],
      ["Step 2\nOne no-spend day a week", "Point", "A rule that is easy to remember and repeat."],
      ["Step 3\nRound-ups into the card", "Point", "The mechanic the app automates, introduced before the app is named."],
      ["$0 in October.\nPocketly did step 3 for me.", "App reveal + CTA", "The payoff slide carries the product and the result together."],
    ],
  }),
  slideshow("glowday-week-1-4", {
    title: "Skincare, week 1 vs week 4",
    appSlug: "glowday",
    handle: "@glowday",
    platform: "TikTok",
    c1: "#6A5A3E",
    c2: "#82735A",
    c3: "#A3977F",
    end: "#4F432E",
    slides: [
      ["Skincare, week 1 vs week 4", "Hook", "A before/after promise is the strongest swipe driver in beauty."],
      ["Week 1\nThree products, no plan", "Before", "Honest starting point, no filter, sets up the contrast."],
      ["Week 4\nSame products, a schedule", "After", "The change is the routine, which is exactly what the app sells."],
      ["The schedule came from\nmy Glowday check-ins", "App reveal + CTA", "Short series, so the reveal comes early and the CTA is the last slide."],
    ],
  }),
];

const slideshowById: Record<string, Slideshow> = Object.fromEntries(SLIDESHOWS.map((s) => [s.id, s]));

export function getSlideshow(id: string): Slideshow | null {
  return slideshowById[id] || null;
}
