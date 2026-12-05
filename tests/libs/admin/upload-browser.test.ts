import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sha256Hex, videoTypeOf } from "@/libs/admin/upload-browser";

describe("videoTypeOf", () => {
  it("accepts MP4, MOV and WebM by type or extension", () => {
    assert.equal(videoTypeOf({ name: "a.mp4", type: "video/mp4" }), "video/mp4");
    assert.equal(videoTypeOf({ name: "a.MOV", type: "" }), "video/quicktime");
    assert.equal(videoTypeOf({ name: "a.m4v", type: "" }), "video/mp4");
    assert.equal(videoTypeOf({ name: "a.webm", type: "video/webm" }), "video/webm");
  });

  it("rejects anything else", () => {
    assert.equal(videoTypeOf({ name: "a.avi", type: "video/x-msvideo" }), null);
    assert.equal(videoTypeOf({ name: "a.jpg", type: "image/jpeg" }), null);
  });
});

describe("sha256Hex", () => {
  it("hashes a file the way the Data API checks it", async () => {
    assert.equal(await sha256Hex(new Blob(["abc"])), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
