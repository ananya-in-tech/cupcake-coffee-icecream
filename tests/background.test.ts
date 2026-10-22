import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { DAY, SCENE_IDS, nextBoundary, sceneAt, sceneLabel, sceneRange, type SceneId } from "../src/background/scenes";
import { DEFAULT_PREFS, resolveScene, sanitizePrefs } from "../src/background/prefs";
import { createBackgroundController, type Env } from "../src/background/controller";

/** A local time on an arbitrary day. The schedule only looks at the hour and minute. */
const at = (h: number, m = 0, s = 0, day = 15) => new Date(2026, 5, day, h, m, s, 0);

describe("schedule", () => {
  const cases: [number, number, SceneId][] = [
    [2, 59, "night"],
    [3, 0, "before-dawn"],
    [5, 59, "before-dawn"],
    [6, 0, "dawn"],
    [6, 59, "dawn"],
    [7, 0, "morning"],
    [10, 59, "morning"],
    [11, 0, "afternoon"],
    [14, 59, "afternoon"],
    [15, 0, "before-dusk"],
    [15, 59, "before-dusk"],
    [16, 0, "dusk"],
    [17, 59, "dusk"],
    [18, 0, "evening"],
    [18, 59, "evening"],
    [19, 0, "night"],
    [23, 59, "night"],
    [0, 0, "night"],
  ];
  for (const [h, m, want] of cases) {
    it(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} is ${want}`, () => assert.equal(sceneAt(at(h, m)), want));
  }

  it("covers all 1,440 minutes of the day exactly once, in order, with no gaps", () => {
    const seen: SceneId[] = [];
    for (let m = 0; m < 1440; m++) {
      const id = sceneAt(at(Math.floor(m / 60), m % 60));
      assert.ok((SCENE_IDS as readonly string[]).includes(id), `minute ${m} has no scene`);
      if (seen[seen.length - 1] !== id) seen.push(id);
    }
    // Midnight falls inside Night, so the day starts and ends with it; every other scene appears once.
    assert.deepEqual(seen, ["night", "before-dawn", "dawn", "morning", "afternoon", "before-dusk", "dusk", "evening", "night"]);
  });

  it("ignores seconds within a minute", () => {
    assert.equal(sceneAt(at(5, 59, 59)), "before-dawn");
    assert.equal(sceneAt(at(6, 0, 0)), "dawn");
  });

  it("has one entry per scene and strictly increasing start times", () => {
    assert.equal(DAY.length, SCENE_IDS.length);
    assert.equal(new Set(DAY.map((d) => d.id)).size, DAY.length);
    const starts = DAY.map((d) => d.start);
    assert.deepEqual([...starts].sort(), starts);
    assert.equal(new Set(starts).size, starts.length);
  });

  it("describes ranges for display, wrapping at the end of the day", () => {
    assert.equal(sceneRange("dawn"), "06:00 to 07:00");
    assert.equal(sceneRange("night"), "19:00 to 03:00");
    assert.equal(sceneLabel("before-dusk"), "Before dusk");
  });
});

describe("next boundary", () => {
  const hm = (d: Date) => `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  it("is the next start time today", () => {
    assert.equal(hm(nextBoundary(at(8, 30))), "15 11:00");
    assert.equal(hm(nextBoundary(at(5, 59, 59))), "15 6:00");
  });
  it("moves on when exactly on a boundary", () => assert.equal(hm(nextBoundary(at(6, 0))), "15 7:00"));
  it("rolls over midnight: night lasts until 03:00 the next day", () => {
    assert.equal(hm(nextBoundary(at(23, 30))), "16 3:00");
    assert.equal(hm(nextBoundary(at(19, 0))), "16 3:00");
  });
  it("after midnight but before 03:00 stays on the same date", () => assert.equal(hm(nextBoundary(at(1, 15))), "15 3:00"));
});

describe("preferences", () => {
  it("defaults to automatic", () => assert.deepEqual(sanitizePrefs(undefined), DEFAULT_PREFS));
  it("keeps a valid manual choice", () => assert.deepEqual(sanitizePrefs({ mode: "manual", manualScene: "dusk" }), { mode: "manual", manualScene: "dusk" }));
  it("keeps the last manual scene while automatic", () => assert.deepEqual(sanitizePrefs({ mode: "auto", manualScene: "night" }), { mode: "auto", manualScene: "night" }));
  it("falls back to automatic for a bad mode", () => assert.equal(sanitizePrefs({ mode: "sideways", manualScene: "dusk" }).mode, "auto"));
  it("falls back to automatic when manual names a missing scene", () => {
    for (const manualScene of ["sunrise", "", 7, null, undefined, {}]) assert.equal(sanitizePrefs({ mode: "manual", manualScene }).mode, "auto");
  });
  it("survives junk of any shape", () => {
    for (const junk of [null, 0, "x", [], true, NaN]) assert.deepEqual(sanitizePrefs(junk), DEFAULT_PREFS);
  });
  it("resolves manual regardless of time and automatic from the clock", () => {
    assert.equal(resolveScene({ mode: "manual", manualScene: "night" }, at(12)), "night");
    assert.equal(resolveScene({ mode: "auto", manualScene: "night" }, at(12)), "afternoon");
  });
});

/** A controllable clock and timer queue, and a way to fire "resume" events. No real time passes. */
function fakeEnv(start: Date) {
  let now = start.getTime();
  let nextId = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const resumers = new Set<() => void>();
  const env: Env = {
    now: () => new Date(now),
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id as number);
    },
    onResume(fn) {
      resumers.add(fn);
      return () => resumers.delete(fn);
    },
  };
  return {
    env,
    timers: () => timers.size,
    resumers: () => resumers.size,
    /** Move the clock forward, firing any timers that come due on the way. */
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = Math.max(now, due[1].at);
        due[1].fn();
      }
      now = end;
    },
    /** Jump the clock without firing timers, as when a laptop sleeps or the system time is changed. */
    jumpTo(d: Date) {
      now = d.getTime();
    },
    resume() {
      [...resumers].forEach((fn) => fn());
    },
  };
}

describe("controller", () => {
  it("starts on the scene for the local time", () => {
    const f = fakeEnv(at(8, 0));
    assert.equal(createBackgroundController(DEFAULT_PREFS, f.env).current(), "morning");
  });

  it("changes at the next boundary and keeps going, notifying listeners", () => {
    const f = fakeEnv(at(10, 30));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    const seen: SceneId[] = [];
    c.subscribe(() => seen.push(c.current()));
    f.advance(29 * 60_000);
    assert.equal(c.current(), "morning");
    f.advance(2 * 60_000);
    assert.equal(c.current(), "afternoon");
    f.advance(4 * 3600_000);
    assert.equal(c.current(), "before-dusk");
    f.advance(1 * 3600_000);
    assert.deepEqual(seen, ["afternoon", "before-dusk", "dusk"]);
  });

  it("runs through midnight: night until 03:00, then before dawn", () => {
    const f = fakeEnv(at(23, 0));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    assert.equal(c.current(), "night");
    f.advance(3 * 3600_000);
    assert.equal(c.current(), "night");
    f.advance(61 * 60_000);
    assert.equal(c.current(), "before-dawn");
  });

  it("keeps a manual scene whatever the time, and sets no timer", () => {
    const f = fakeEnv(at(10, 0));
    const c = createBackgroundController({ mode: "manual", manualScene: "night" }, f.env);
    assert.equal(c.current(), "night");
    assert.equal(f.timers(), 0);
    f.advance(12 * 3600_000);
    assert.equal(c.current(), "night");
    f.resume();
    assert.equal(c.current(), "night");
  });

  it("applies a manual choice immediately and ignores later boundaries", () => {
    const f = fakeEnv(at(10, 55));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    let calls = 0;
    c.subscribe(() => calls++);
    c.setPrefs({ mode: "manual", manualScene: "dusk" });
    assert.equal(c.current(), "dusk");
    assert.equal(calls, 1);
    f.advance(2 * 3600_000);
    assert.equal(c.current(), "dusk");
    assert.equal(calls, 1);
  });

  it("returning to automatic selects the scene for the current time at once and restarts the timer", () => {
    const f = fakeEnv(at(12, 0));
    const c = createBackgroundController({ mode: "manual", manualScene: "night" }, f.env);
    c.setPrefs({ mode: "auto", manualScene: "night" });
    assert.equal(c.current(), "afternoon");
    assert.equal(f.timers(), 1);
    f.advance(3 * 3600_000 + 1000);
    assert.equal(c.current(), "before-dusk");
  });

  it("recalculates on resume after the machine slept past boundaries", () => {
    const f = fakeEnv(at(9, 0));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    assert.equal(c.current(), "morning");
    f.jumpTo(at(17, 0)); // slept through four boundaries; the old timer never fired
    assert.equal(c.current(), "morning");
    f.resume();
    assert.equal(c.current(), "dusk");
    assert.equal(f.timers(), 1);
  });

  it("handles the system clock being changed, when the page next resumes", () => {
    const f = fakeEnv(at(13, 0));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    f.jumpTo(at(13, 0, 0, 14)); // a day earlier
    f.jumpTo(at(2, 0));
    f.resume();
    assert.equal(c.current(), "night");
    f.advance(61 * 60_000);
    assert.equal(c.current(), "before-dawn");
  });

  it("refresh() recalculates after navigation", () => {
    const f = fakeEnv(at(6, 59));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    f.jumpTo(at(7, 1));
    c.refresh();
    assert.equal(c.current(), "morning");
  });

  it("never has more than one timer, however often it is refreshed or changed", () => {
    const f = fakeEnv(at(8, 0));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    for (let i = 0; i < 20; i++) {
      c.refresh();
      f.resume();
      c.setPrefs(DEFAULT_PREFS);
    }
    assert.equal(f.timers(), 1);
    assert.equal(f.resumers(), 1);
  });

  it("cleans up: no timers, no listeners, and no more notifications after dispose", () => {
    const f = fakeEnv(at(8, 0));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    let calls = 0;
    c.subscribe(() => calls++);
    c.dispose();
    assert.equal(f.timers(), 0);
    assert.equal(f.resumers(), 0);
    f.advance(24 * 3600_000);
    f.resume();
    c.setPrefs({ mode: "manual", manualScene: "dusk" });
    assert.equal(calls, 0);
    assert.equal(f.timers(), 0);
  });

  it("an unsubscribed listener hears nothing", () => {
    const f = fakeEnv(at(10, 59));
    const c = createBackgroundController(DEFAULT_PREFS, f.env);
    let calls = 0;
    const off = c.subscribe(() => calls++);
    off();
    f.advance(5 * 60_000);
    assert.equal(c.current(), "afternoon");
    assert.equal(calls, 0);
  });
});
