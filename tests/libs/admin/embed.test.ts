import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { embedUrlFromSource, formatDuration, suggestItemId } from "@/libs/admin/embed";
import { isAllowedEmbedUrl } from "@/libs/catalog/media";

describe("embedUrlFromSource", () => {
  const cases: [string, string][] = [
    ["https://www.youtube.com/watch?v=aqz-KE-bpKQ", "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ"],
    ["https://youtu.be/aqz-KE-bpKQ?t=3", "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ"],
    ["https://www.youtube.com/shorts/aqz-KE-bpKQ", "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ"],
    ["https://www.tiktok.com/@calmly/video/7301234567890123456?lang=en", "https://www.tiktok.com/embed/v2/7301234567890123456"],
    ["https://www.instagram.com/reel/C1a2b3c4d5/", "https://www.instagram.com/reel/C1a2b3c4d5/embed"],
    ["https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"],
  ];
  for (const [source, embed] of cases) {
    it(`turns ${new URL(source).hostname} links into an allowed player link`, () => {
      assert.equal(embedUrlFromSource(source), embed);
      assert.ok(isAllowedEmbedUrl(embed));
    });
  }

  it("makes Facebook video links into the video plugin", () => {
    const embed = embedUrlFromSource("https://www.facebook.com/calmly/videos/1234567890/");
    assert.ok(embed?.startsWith("https://www.facebook.com/plugins/video.php?href="));
    assert.ok(isAllowedEmbedUrl(embed!));
  });

  it("returns null for anything it can't embed", () => {
    for (const source of ["not a url", "https://example.com/video/1", "https://www.tiktok.com/@calmly", "javascript:alert(1)", "https://www.instagram.com/calmly/"]) {
      assert.equal(embedUrlFromSource(source), null, source);
    }
  });
});

describe("suggestItemId", () => {
  it("builds a readable ID from the app and the first words of the hook", () => {
    assert.equal(suggestItemId("lumen", "I stopped scrolling at 2am after one change!"), "lumen-i-stopped-scrolling-at-2am-after");
    assert.equal(suggestItemId("pocketly", "POV: tu app del banco, sin miedo"), "pocketly-pov-tu-app-del-banco-sin");
    assert.equal(suggestItemId("lumen", ""), "lumen");
  });

  it("stays within 80 characters and never ends with a hyphen", () => {
    const id = suggestItemId("a".repeat(70), "word another longer");
    assert.ok(id.length <= 80);
    assert.ok(!id.endsWith("-"));
  });
});

describe("formatDuration", () => {
  it("formats seconds as m:ss", () => {
    assert.equal(formatDuration(9.6), "0:10");
    assert.equal(formatDuration(84), "1:24");
    assert.equal(formatDuration(0), "");
    assert.equal(formatDuration(null), "");
  });
});
