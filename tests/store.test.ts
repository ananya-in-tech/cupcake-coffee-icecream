import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { defaultState, normalize } from "../src/store/store";

const withBackground = (background: unknown) => normalize({ settings: { background } }).settings.background;

describe("saved background preference", () => {
  it("defaults to automatic", () => assert.equal(defaultState().settings.background.mode, "auto"));
  it("survives a backup and restore", () => {
    const s = defaultState();
    s.settings.background = { mode: "manual", manualScene: "dusk" };
    const restored = normalize(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(restored.settings.background, { mode: "manual", manualScene: "dusk" });
  });
  it("keeps a manual choice and the remembered scene", () => assert.deepEqual(withBackground({ mode: "manual", manualScene: "night" }), { mode: "manual", manualScene: "night" }));
  it("keeps the remembered manual scene while automatic", () => assert.deepEqual(withBackground({ mode: "auto", manualScene: "dawn" }), { mode: "auto", manualScene: "dawn" }));
  it("falls back to automatic for a missing preference", () => {
    assert.equal(normalize({}).settings.background.mode, "auto");
    assert.equal(normalize({ settings: {} }).settings.background.mode, "auto");
    assert.equal(normalize(null).settings.background.mode, "auto");
  });
  it("falls back to automatic for an invalid mode or scene", () => {
    for (const bad of [{ mode: "weird", manualScene: "dusk" }, { mode: "manual", manualScene: "midnight" }, { mode: "manual" }, "dusk", 42, []]) {
      assert.equal(withBackground(bad).mode, "auto");
    }
  });
  it("an old backup made before backgrounds existed still restores, in automatic mode", () => {
    const old = { version: 1, settings: { name: "Ananya", dailyProblems: 3 }, progress: {}, custom: [], contests: [], days: {}, sessions: [], timer: null };
    const restored = normalize(old);
    assert.equal(restored.settings.name, "Ananya");
    assert.equal(restored.settings.background.mode, "auto");
  });
});
