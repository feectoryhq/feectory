import assert from "node:assert/strict";
import { test } from "node:test";
import { hasMediaVariant, isAllowedEmbedUrl, mediaPath, sanitizeMedia } from "@/libs/catalog/media";

test("builds media paths through this app's route", () => {
  assert.equal(mediaPath("ad-1", "thumb"), "/api/media/ad-1/thumb");
  assert.equal(mediaPath("a/b", "video"), "/api/media/a%2Fb/video");
});

test("only embeds known platform players over https", () => {
  assert.equal(isAllowedEmbedUrl("https://www.youtube-nocookie.com/embed/x"), true);
  assert.equal(isAllowedEmbedUrl("https://www.tiktok.com/embed/v2/1"), true);
  assert.equal(isAllowedEmbedUrl("http://www.youtube.com/embed/x"), false);
  assert.equal(isAllowedEmbedUrl("https://evil.example/embed"), false);
  assert.equal(isAllowedEmbedUrl("https://www.youtube.com.evil.example/embed"), false);
  assert.equal(isAllowedEmbedUrl("javascript:alert(1)"), false);
  assert.equal(isAllowedEmbedUrl("not a url"), false);
});

test("keeps valid media and drops the rest", () => {
  assert.deepEqual(sanitizeMedia({ type: "embed", embedUrl: "https://www.youtube.com/embed/x" }), {
    type: "embed",
    embedUrl: "https://www.youtube.com/embed/x",
  });
  assert.equal(sanitizeMedia({ type: "embed", embedUrl: "https://evil.example" }), undefined);
  assert.deepEqual(sanitizeMedia({ type: "hosted", variants: ["video", "thumb", "original"], width: 1080, height: "x" }), {
    type: "hosted",
    variants: ["video", "thumb"],
    width: 1080,
    height: null,
    durationSeconds: null,
  });
  assert.equal(sanitizeMedia({ type: "hosted", variants: ["thumb"] }), undefined);
  assert.equal(sanitizeMedia(null), undefined);
  assert.equal(sanitizeMedia("hosted"), undefined);
});

test("knows which variants an item has", () => {
  const hosted = { media: { type: "hosted" as const, variants: ["video" as const, "thumb" as const], width: null, height: null, durationSeconds: null } };
  assert.equal(hasMediaVariant(hosted, "thumb"), true);
  assert.equal(hasMediaVariant(hosted, "poster"), false);
  assert.equal(hasMediaVariant({ media: { type: "embed", embedUrl: "https://www.youtube.com/embed/x" } }, "video"), false);
  assert.equal(hasMediaVariant({}, "video"), false);
});
