import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { SHEETS, isProblem, sheetById } from "../src/data";
import { dailyTargets, nextSteps, outputBy, patternStats, readiness, topMistakes, weekReview } from "../src/store/analytics";
import { addDays, today, weekStart } from "../src/store/dates";
import { defaultState } from "../src/store/store";
import { pendingReminders, planNotifications } from "../src/reminders";
import type { State } from "../src/store/types";

const dsa = sheetById("dsa")!;
const problems = dsa.items.filter((i) => isProblem(dsa, i));
const t = today();

function solved(ids: string[], on: string, extra = {}): State {
  const s = defaultState();
  ids.forEach((id) => (s.progress[id] = { status: "done", doneOn: on, interval: 7, next: addDays(on, 7), ...extra }));
  return s;
}

describe("patterns", () => {
  it("shows solved counts by topic", () => {
    const first = dsa.sections.find((sec) => sec.groups.some((g) => g.items.some((i) => i.diff)))!;
    const ids = first.groups.flatMap((g) => g.items).filter((i) => i.diff).slice(0, 2).map((i) => i.id);
    const row = patternStats(solved(ids, t)).find((p) => p.title === first.title)!;
    assert.equal(row.solved, 2);
    assert.ok(row.retention! > 0.95);
    assert.equal(row.weak, false);
  });
  it("flags a topic you've forgotten and suggests revising it first", () => {
    const first = dsa.sections.find((sec) => sec.groups.some((g) => g.items.some((i) => i.diff)))!;
    const ids = first.groups.flatMap((g) => g.items).filter((i) => i.diff).slice(0, 2).map((i) => i.id);
    const stats = patternStats(solved(ids, addDays(t, -120)));
    const row = stats.find((p) => p.title === first.title)!;
    assert.equal(row.weak, true);
    assert.match(nextSteps(stats)[0], /Revise/);
  });
  it("marks untouched topics as not started", () => {
    assert.ok(patternStats(defaultState()).every((p) => p.retention === null && p.advice === "Not started"));
  });
});

describe("readiness", () => {
  it("starts at zero and stays within 0 to 100", () => {
    assert.equal(readiness(defaultState()).score, 0);
    const all = solved(SHEETS.flatMap((s) => s.items.map((i) => i.id)), t);
    const r = readiness(all);
    assert.ok(r.score > 70 && r.score <= 100, String(r.score));
    assert.ok(Math.abs(r.coverage - 1) < 1e-9);
  });
  it("doesn't reward remembering a tiny amount", () => {
    assert.ok(readiness(solved([problems[0].id], t)).score < 5);
  });
  it("drops as memory fades", () => {
    const ids = problems.slice(0, 20).map((p) => p.id);
    assert.ok(readiness(solved(ids, t)).score > readiness(solved(ids, addDays(t, -200))).score);
  });
});

describe("daily targets", () => {
  it("spreads what's left over the days until the interview", () => {
    const s = defaultState();
    s.settings.targetDate = addDays(t, 10);
    const d = dailyTargets(s);
    assert.equal(d.daysLeft, 10);
    assert.equal(d.problemsPerDay, Math.ceil(d.problemsLeft / 10));
  });
  it("copes with a date that has passed", () => {
    const s = defaultState();
    s.settings.targetDate = addDays(t, -5);
    assert.equal(dailyTargets(s).daysLeft, 0);
  });
});

describe("mistakes and the weekly review", () => {
  const ws = weekStart();
  const s = solved(problems.slice(0, 3).map((p) => p.id), ws, { mistakes: [{ tag: "off-by-one", on: ws }] });
  s.progress[problems[0].id].mistakes!.push({ tag: "too-slow", on: ws });
  s.days[ws] = { minutes: { dsa: 30 }, energy: 4, mood: 2 };

  it("ranks mistakes", () => {
    const top = topMistakes(s);
    assert.equal(top[0].tag, "off-by-one");
    assert.equal(top[0].count, 3);
    assert.equal(top.length, 2);
  });
  it("fills in the week from what was logged", () => {
    const w = weekReview(s, ws);
    assert.equal(w.solved, 3);
    assert.equal(w.minutes, 30);
    assert.equal(w.energy, 4);
    assert.equal(w.mood, 2);
    assert.equal(w.mistakes[0].tag, "off-by-one");
    assert.ok(w.wins.some((x) => /daily goal/.test(x)));
  });
  it("leaves out mistakes from other weeks", () => {
    assert.equal(weekReview(s, addDays(ws, -14)).mistakes.length, 0);
  });
  it("compares energy with output", () => {
    const row = outputBy(s, "energy").find((r) => r.level === 4)!;
    assert.equal(row.days, 1);
    assert.equal(row.solved, 3);
  });
});

describe("reminders", () => {
  const evening = new Date(2026, 0, 10, 20).getTime();
  const on = "2026-01-10";
  it("reminds you of revisions due and contests within a day, once each", () => {
    const s = solved([problems[0].id], "2026-01-01");
    const contest = { id: "x", name: "Round 1", site: "Codeforces", start: evening + 3_600_000 * 5 };
    const far = { id: "y", name: "Round 2", site: "Codeforces", start: evening + 3_600_000 * 50 };
    const r = pendingReminders(s, [contest, far], evening, on);
    assert.deepEqual(r.map((x) => x.id).sort(), ["contest-x", `due-${on}`]);
  });
  it("respects the settings", () => {
    const s = solved([problems[0].id], "2026-01-01");
    s.settings.remindRevisions = false;
    assert.equal(pendingReminders(s, [], evening, on).length, 0);
  });
});

describe("the phone's reminder schedule", () => {
  const morning = new Date(2026, 0, 10, 7).getTime();
  const on = "2026-01-10";
  it("plans revisions each morning, contests an hour early, and only the future", () => {
    const s = solved([problems[0].id], "2026-01-01");
    s.progress[problems[1].id] = { status: "done", doneOn: on, next: "2026-01-12", interval: 2 };
    const plan = planNotifications(s, [{ id: "c", name: "Round", site: "Codeforces", start: morning + 5 * 3_600_000 }, { id: "past", name: "Old", site: "Codeforces", start: morning - 1 }], morning, on);
    const due = plan.filter((p) => p.route === "revise");
    assert.equal(new Date(due[0].at).getHours(), 9);
    assert.equal(due[0].title, "1 revision due");
    assert.equal(due.find((p) => new Date(p.at).getDate() === 12)?.title, "2 revisions due");
    const contest = plan.filter((p) => p.route === "contests");
    assert.equal(contest.length, 1);
    assert.equal(contest[0].at, morning + 4 * 3_600_000);
    assert.ok(plan.every((p) => p.at > morning));
    assert.equal(new Set(plan.map((p) => p.id)).size, plan.length);
  });
  it("nudges in the evening only when a streak is at risk", () => {
    // Streaks are counted back from the real today, so this uses today's date.
    const s = solved([problems[0].id], addDays(t, -1));
    const [y, m, d] = t.split("-").map(Number);
    const early = new Date(y, m - 1, d, 0, 1).getTime();
    const plan = planNotifications(s, [], early, t);
    assert.equal(plan.filter((p) => p.route === "dashboard").length, 1);
    assert.equal(new Date(plan.find((p) => p.route === "dashboard")!.at).getHours(), 20);
    s.settings.remindStreak = false;
    assert.equal(planNotifications(s, [], early, t).filter((p) => p.route === "dashboard").length, 0);
  });
});
