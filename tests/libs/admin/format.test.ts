import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { countSentences, formatChecks, formatSpecs, nextSegment, parseDuration, parseTranscriptPaste, suggestSegments, type FormatInput } from "@/libs/admin/format";

const good: FormatInput = {
  hook: "I stopped scrolling at 2am after one change",
  hookAccent: "one change",
  summary: "Opens on a moment the viewer recognises instantly, then promises a single fix. The app only appears once the problem has landed.",
  points: ["Specific time stamp in the first second (“2am”).", "“One change” lowers the effort.", "Product reveal waits until 0:08."],
  segments: [
    { label: "Hook", start: 0, end: 3, text: "Face to camera in bed." },
    { label: "Problem", start: 3, end: 8, text: "Late-night scrolling." },
    { label: "Demo", start: 8, end: 19, text: "Wind-down timer." },
    { label: "CTA", start: 19, end: 24, text: "“Try it tonight” end card." },
  ],
  specs: "9:16 · 0:24 · voiceover",
  note: "Borrow the “one change” framing.",
  licensingStatus: "attribution_only",
  durationSeconds: 24,
};

const failing = (input: FormatInput) => formatChecks(input).filter((c) => !c.ok).map((c) => c.id);

describe("formatChecks", () => {
  it("passes a breakdown written in the house format", () => {
    assert.deepEqual(failing(good), []);
  });

  it("flags each part that's missing or off-format", () => {
    assert.deepEqual(failing({ ...good, hook: "", hookAccent: "" }), ["hook"]);
    assert.deepEqual(failing({ ...good, hookAccent: "two changes" }), ["accent"]);
    assert.deepEqual(failing({ ...good, summary: "Just one sentence." }), ["summary"]);
    assert.deepEqual(failing({ ...good, points: ["one", "two"] }), ["points"]);
    assert.deepEqual(failing({ ...good, specs: " ", note: "" }), ["specs", "note"]);
    assert.deepEqual(failing({ ...good, licensingStatus: "unreviewed" }), ["licensing"]);
  });

  it("checks the structure covers the post with the standard labels", () => {
    const hint = (segments: FormatInput["segments"], durationSeconds: number | null = 24) =>
      formatChecks({ ...good, segments, durationSeconds }).find((c) => c.id === "structure")?.hint;
    const [a, b, c, d] = good.segments as [FormatInput["segments"][0], FormatInput["segments"][0], FormatInput["segments"][0], FormatInput["segments"][0]];
    assert.match(hint([a, b])!, /three to six/);
    assert.match(hint([{ ...a, label: "Intro" }, b, c, d])!, /standard labels/);
    assert.match(hint([b, { ...a, start: 3, end: 8 }, c, d])!, /Start with the Hook/);
    assert.match(hint([a, { ...b, start: 4 }, c, d])!, /gap/);
    assert.match(hint([a, b, c, { ...d, end: 20 }])!, /length/);
    assert.equal(hint([a, b, c, { ...d, end: 20 }], null), undefined);
    assert.match(hint([{ ...a, short: "one two three four five six seven" }, b, c, d])!, /six words/);
  });

  it("checks source attribution and parent app status when provided", () => {
    assert.deepEqual(failing({ ...good, sourceUrl: "https://www.tiktok.com/@lumen/video/1", advertiser: "Lumen", appPublished: true }), []);
    assert.deepEqual(failing({ ...good, sourceUrl: "", advertiser: "Lumen", appPublished: false }), ["source", "app"]);
  });
});

describe("helpers", () => {
  it("parses lengths", () => {
    assert.equal(parseDuration("0:24"), 24);
    assert.equal(parseDuration("1:05"), 65);
    assert.equal(parseDuration("12"), 12);
    assert.equal(parseDuration("soon"), null);
  });

  it("counts sentences, ignoring closing quotes", () => {
    assert.equal(countSentences(""), 0);
    assert.equal(countSentences("No full stop"), 1);
    assert.equal(countSentences("It says “try it tonight.” Then it ends."), 2);
  });

  it("suggests standard parts covering the whole video", () => {
    const parts = suggestSegments(24);
    assert.deepEqual(parts.map((p) => p.label), ["Hook", "Problem", "Demo", "CTA"]);
    assert.equal(parts[0]!.start, 0);
    assert.equal(parts.at(-1)!.end, 24);
    for (let i = 1; i < parts.length; i++) assert.equal(parts[i]!.start, parts[i - 1]!.end);
  });

  it("adds rows that continue from the last part to the end of the video", () => {
    const first = nextSegment([], 24);
    assert.deepEqual([first.label, first.start, first.end], ["Hook", 0, 3]);
    const second = nextSegment([first], 24);
    assert.deepEqual([second.label, second.start, second.end], ["Problem", 3, 24]);
    const third = nextSegment([first, { ...second, end: 10 }], 24);
    assert.deepEqual([third.label, third.start, third.end], ["Demo", 10, 24]);
  });

  it("adds 3-second rows when the length isn't known", () => {
    const row = nextSegment([{ label: "Hook", start: 0, end: 3, text: "" }], null);
    assert.deepEqual([row.start, row.end], [3, 6]);
  });

  it("formats house-style specs from dimensions and length", () => {
    assert.equal(formatSpecs(1080, 1920, "0:24"), "9:16 · 0:24");
    assert.equal(formatSpecs(1080, 1350, "0:15"), "4:5 · 0:15");
    assert.equal(formatSpecs(1920, 1080, "1:10"), "16:9 · 1:10");
    assert.equal(formatSpecs(null, null, "0:24"), "0:24");
  });

  it("parses pasted WEBVTT and timestamped transcript lines", () => {
    assert.deepEqual(
      parseTranscriptPaste("WEBVTT\n\n00:00:00.500 --> 00:00:02.000\nFirst line\n\n00:00:02.000 --> 00:00:04.500\nSecond line"),
      [
        { start: 0.5, end: 2, text: "First line" },
        { start: 2, end: 4.5, text: "Second line" },
      ],
    );
    assert.deepEqual(parseTranscriptPaste("0:00 Opening line\n0:03 Second line\n0:08-0:12 Final line"), [
      { start: 0, end: 3, text: "Opening line" },
      { start: 3, end: 8, text: "Second line" },
      { start: 8, end: 12, text: "Final line" },
    ]);
  });
});
