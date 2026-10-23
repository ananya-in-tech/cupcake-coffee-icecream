import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { SHEETS } from "../src/data";
import { safeLink } from "../src/store/links";
import { normalize } from "../src/store/store";

const itemId = SHEETS[0].sections[0].groups[0].items[0].id;

const UNSAFE = [
  "javascript:alert(1)",
  "JavaScript:alert(1)",
  "  javascript:alert(document.cookie)",
  "\tjava\nscript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)",
  "//evil.example.com",
  "https://",
  "ftp://example.com/file",
  "",
];

describe("safeLink", () => {
  it("keeps web links, trimmed", () => {
    assert.equal(safeLink("https://leetcode.com/problems/two-sum/"), "https://leetcode.com/problems/two-sum/");
    assert.equal(safeLink("  HTTP://example.com "), "HTTP://example.com");
  });
  it("drops anything that isn't an http(s) address", () => {
    for (const v of UNSAFE) assert.equal(safeLink(v), undefined, JSON.stringify(v));
  });
  it("drops values that aren't strings", () => {
    for (const v of [undefined, null, 42, {}, ["https://a.b"]]) assert.equal(safeLink(v), undefined);
  });
});

/** A backup or synced copy that someone tampered with. */
function crafted(link: string) {
  return {
    version: 1,
    progress: { [itemId]: { status: "done", reviews: [], link, note: "keep me" } },
    custom: [{ id: "c1", date: "2026-10-01", name: "Two sum", link, platform: "LeetCode", topic: "Arrays", diff: "E", reviews: [] }],
  };
}

describe("normalize() re-checks links from outside", () => {
  for (const bad of UNSAFE.filter(Boolean)) {
    it(`drops ${JSON.stringify(bad)} on restore and sync`, () => {
      // Restore and sync both parse JSON and pass it through normalize().
      const state = normalize(JSON.parse(JSON.stringify(crafted(bad))));
      assert.equal(state.progress[itemId].link, undefined);
      assert.ok(!("link" in state.custom[0]));
      // Everything else on the entry survives.
      assert.equal(state.progress[itemId].note, "keep me");
      assert.equal(state.custom[0].name, "Two sum");
    });
  }

  it("keeps good links untouched", () => {
    const good = "https://leetcode.com/problems/two-sum/";
    const state = normalize(crafted(good));
    assert.equal(state.progress[itemId].link, good);
    assert.equal(state.custom[0].link, good);
  });

  it("ignores custom entries that aren't objects", () => {
    const state = normalize({ custom: [null, "x", 3, { id: "ok", name: "n", link: "javascript:1" }] });
    assert.equal(state.custom.length, 1);
    assert.equal(state.custom[0].id, "ok");
    assert.equal(state.custom[0].link, undefined);
  });
});
