import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_INIT_SCRIPT,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  clampSidebarWidth,
} from "@/libs/dashboard/sidebar";

describe("clampSidebarWidth", () => {
  it("keeps widths inside the limits and rounds them", () => {
    assert.equal(clampSidebarWidth(300.4), 300);
    assert.equal(clampSidebarWidth(SIDEBAR_MIN_WIDTH - 50), SIDEBAR_MIN_WIDTH);
    assert.equal(clampSidebarWidth(SIDEBAR_MAX_WIDTH + 50), SIDEBAR_MAX_WIDTH);
  });

  it("falls back to the default for anything that isn't a number", () => {
    assert.equal(clampSidebarWidth(Number.NaN), SIDEBAR_DEFAULT_WIDTH);
    assert.equal(clampSidebarWidth(Number.POSITIVE_INFINITY), SIDEBAR_DEFAULT_WIDTH);
  });
});

describe("SIDEBAR_INIT_SCRIPT", () => {
  function run(stored: Record<string, string>) {
    const attrs: Record<string, string> = {};
    const style: Record<string, string> = {};
    const documentElement = {
      setAttribute: (k: string, v: string) => (attrs[k] = v),
      style: { setProperty: (k: string, v: string) => (style[k] = v) },
    };
    const localStorage = { getItem: (k: string) => stored[k] ?? null };
    new Function("document", "localStorage", SIDEBAR_INIT_SCRIPT)({ documentElement }, localStorage);
    return { attrs, style };
  }

  it("applies a saved collapsed state and width before paint", () => {
    const { attrs, style } = run({ "feectory.sidebar.v1": "collapsed", "feectory.sidebar-width.v1": "300" });
    assert.equal(attrs["data-sidebar"], "collapsed");
    assert.equal(style["--sidebar-w"], "300px");
  });

  it("ignores widths outside the limits and nothing saved", () => {
    assert.deepEqual(run({ "feectory.sidebar-width.v1": "9999" }), { attrs: {}, style: {} });
    assert.deepEqual(run({}), { attrs: {}, style: {} });
  });
});
