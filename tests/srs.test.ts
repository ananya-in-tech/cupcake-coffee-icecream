import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { firstReview, gradeReview, nextInterval, previewIntervals, retention } from "../src/store/srs";
import { defaultState, normalize, reducer } from "../src/store/store";
import { mergeStates } from "../src/sync/merge";
import { reviewQueue } from "../src/store/stats";
import { SHEETS } from "../src/data";
import { today } from "../src/store/dates";

const ID = SHEETS[0].items.find((i) => i.diff)!.id;

describe("SM-2 scheduling", () => {
  it("spaces the first revision by how the solve went", () => {
    assert.equal(firstReview("2026-01-01", 1).next, "2026-01-03");
    assert.equal(firstReview("2026-01-01", 2).next, "2026-01-08");
    assert.equal(firstReview("2026-01-01", 3).next, "2026-01-22");
  });
  it("orders the ratings: Again < Hard < Good < Easy", () => {
    const g = previewIntervals({ reps: 3, interval: 10, ease: 2.5 });
    assert.ok(g.again < g.hard && g.hard < g.good && g.good < g.easy, JSON.stringify(g));
  });
  it("Again resets the streak, comes back tomorrow and lowers the ease", () => {
    const r = gradeReview({ reps: 4, interval: 30, ease: 2.5 }, "again", "2026-01-01");
    assert.equal(r.next, "2026-01-02");
    assert.equal(r.reps, 0);
    assert.equal(r.ease, 2.3);
    assert.equal(r.lapses, 1);
  });
  it("follows the classic 1, 6, then interval × ease for a new card", () => {
    let c: { reps?: number; interval?: number; ease?: number } = { reps: 0, interval: 0, ease: 2.5 };
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      c = { ...c, ...nextInterval(c, "good") };
      seen.push(c.interval!);
    }
    assert.deepEqual(seen, [1, 6, 15]);
  });
  it("never lets ease fall below 1.3", () => {
    let r = { reps: 2, interval: 5, ease: 1.35 };
    for (let i = 0; i < 6; i++) r = { ...r, ...nextInterval(r, "hard") };
    assert.ok(r.ease >= 1.3);
  });
  it("records the review and counts it", () => {
    const r = gradeReview({ reviews: ["2025-12-01"] }, "good", "2026-01-01");
    assert.deepEqual(r.reviews, ["2025-12-01", "2026-01-01"]);
    assert.equal(r.stage, 1);
  });
  it("picks up items saved under the old schedule without losing their place", () => {
    const old = { conf: 2 as const, stage: 1, next: "2026-01-10", reviews: ["2026-01-01"] };
    const r = gradeReview(old, "good", "2026-01-10");
    assert.ok(r.interval! >= 6);
    assert.equal(r.next! > "2026-01-10", true);
  });
  it("estimates memory at about 90% on the due date, fading after it", () => {
    const r = { interval: 10, reviews: ["2026-01-01"], next: "2026-01-11" };
    assert.equal(Math.round(retention(r, undefined, "2026-01-11") * 100), 90);
    assert.ok(retention(r, undefined, "2026-02-20") < 0.7);
    assert.equal(retention(r, undefined, "2026-01-01"), 1);
  });
});

describe("reducer", () => {
  const done = reducer(defaultState(), { type: "toggleProblem", id: ID });
  it("rates a sheet item", () => {
    const s = reducer(done, { type: "review", key: "item:" + ID, grade: "again", recalled: false });
    assert.equal(s.progress[ID].reps, 0);
    assert.deepEqual(s.progress[ID].recall, { right: 0, wrong: 1 });
  });
  it("rates a flashcard, and upserting the same block keeps its schedule", () => {
    const card = { id: "n-a", noteId: "n", source: "a", front: "Q", back: "A", created: "2026-01-01", next: "2026-01-01", reps: 0, interval: 0, ease: 2.5 };
    let s = reducer(defaultState(), { type: "upsertCards", cards: [card] });
    s = reducer(s, { type: "review", key: "card:n-a", grade: "good" });
    const reps = s.cards[0].reps;
    s = reducer(s, { type: "upsertCards", cards: [{ ...card, id: "other", back: "Better" }] });
    assert.equal(s.cards.length, 1);
    assert.equal(s.cards[0].back, "Better");
    assert.equal(s.cards[0].reps, reps);
    assert.equal(reviewQueue(s).length, 1);
  });
  it("toggles mistake labels and keeps them on unsolved items", () => {
    let s = reducer(defaultState(), { type: "toggleMistake", key: "item:" + ID, tag: "off-by-one" });
    assert.equal(s.progress[ID].mistakes?.length, 1);
    s = reducer(s, { type: "toggleMistake", key: "item:" + ID, tag: "off-by-one" });
    assert.equal(s.progress[ID], undefined);
  });
  it("makes a done item due today", () => {
    const s = reducer(done, { type: "dueNow", key: "item:" + ID });
    assert.equal(s.progress[ID].next, today());
    assert.equal(reviewQueue(s).length, 1);
  });
  it("counts each note once a day", () => {
    let s = reducer(defaultState(), { type: "noteEdited", id: "a", date: "2026-01-01" });
    s = reducer(s, { type: "noteEdited", id: "a", date: "2026-01-01" });
    assert.deepEqual(s.days["2026-01-01"].notes, ["a"]);
  });
});

describe("saved data", () => {
  it("fills in the new fields for an old backup", () => {
    const s = normalize({ settings: { name: "A" }, progress: {} });
    assert.deepEqual(s.cards, []);
    assert.deepEqual(s.upsolves, []);
    assert.deepEqual(s.settings.handles, { codeforces: "", leetcode: "", atcoder: "" });
  });
  it("drops a proxy address that isn't a web address", () => {
    assert.equal(normalize({ settings: { proxyUrl: "javascript:alert(1)" } }).settings.proxyUrl, "");
  });
  it("merges cards, upsolves and day logs from two devices", () => {
    const base = defaultState();
    const a = { ...base, upsolves: [{ id: "1", platform: "x", contest: "c", problem: "p", added: "2026-01-01" }], days: { "2026-01-01": { minutes: {}, energy: 4, notes: ["a"] } } };
    const b = { ...base, upsolves: [{ id: "2", platform: "x", contest: "c", problem: "q", added: "2026-01-01" }], days: { "2026-01-01": { minutes: {}, mood: 2, notes: ["b"] } } };
    const m = mergeStates(a, b);
    assert.equal(m.upsolves.length, 2);
    assert.equal(m.days["2026-01-01"].energy, 4);
    assert.equal(m.days["2026-01-01"].mood, 2);
    assert.deepEqual(m.days["2026-01-01"].notes, ["a", "b"]);
  });
});
