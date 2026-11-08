import { SHEETS, isProblem, sheetById } from "../data";
import { addDays, diffDays, today, weekStart } from "./dates";
import { totalsByCategory } from "./focus";
import { retention } from "./srs";
import { daySummaries, reviewQueue, sheetProgress, solvedByDate, streaks } from "./stats";
import type { MistakeTag, State } from "./types";

export const MISTAKE_LABEL: Record<MistakeTag, string> = {
  "off-by-one": "Off-by-one",
  "edge-case": "Missed edge case",
  "wrong-pattern": "Wrong pattern",
  "too-slow": "Too slow",
};
export const MISTAKE_TAGS = Object.keys(MISTAKE_LABEL) as MistakeTag[];

export interface MistakeCount {
  tag: MistakeTag;
  label: string;
  count: number;
}

/** Your most common mistakes across every problem, between two dates. */
export function topMistakes(state: State, limit = 3, from = "", to = "9999"): MistakeCount[] {
  const counts = new Map<MistakeTag, number>();
  const add = (list?: { tag: MistakeTag; on: string }[]) => list?.forEach((m) => m.on >= from && m.on <= to && counts.set(m.tag, (counts.get(m.tag) ?? 0) + 1));
  Object.values(state.progress).forEach((p) => add(p.mistakes));
  state.custom.forEach((c) => add(c.mistakes));
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, label: MISTAKE_LABEL[tag], count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export interface PatternStat {
  title: string;
  solved: number;
  total: number;
  /** Average estimated memory of what you've solved, 0 to 1. Null until something is solved. */
  retention: number | null;
  mistakes: number;
  weak: boolean;
  advice: string;
}

/** Below this, a pattern you've worked on counts as fading. */
const WEAK_RETENTION = 0.75;

/** One row per DSA topic: how much you've solved and how well you remember it. */
export function patternStats(state: State, on = today()): PatternStat[] {
  const dsa = sheetById("dsa");
  if (!dsa) return [];
  return dsa.sections
    .map((sec) => {
      const items = sec.groups.flatMap((g) => g.items).filter((it) => isProblem(dsa, it));
      const done = items.map((it) => state.progress[it.id]).filter((p) => p?.status === "done");
      const memory = done.length ? done.reduce((a, p) => a + retention(p, p.doneOn, on), 0) / done.length : null;
      const mistakes = items.reduce((a, it) => a + (state.progress[it.id]?.mistakes?.length ?? 0), 0);
      const coverage = items.length ? done.length / items.length : 0;
      const fading = memory !== null && memory < WEAK_RETENTION;
      const weak = fading || (done.length >= 3 && mistakes / done.length >= 0.5);
      let advice = "";
      if (fading) advice = `Revise: memory is down to about ${Math.round((memory ?? 0) * 100)}%`;
      else if (weak) advice = `${mistakes} mistakes logged across ${done.length} problems. Reread your notes, then solve 2 more`;
      else if (done.length === 0) advice = "Not started";
      else if (coverage < 0.5) advice = `Solve ${Math.min(5, items.length - done.length)} more to build coverage`;
      else advice = "On track";
      return { title: sec.title, solved: done.length, total: items.length, retention: memory, mistakes, weak, advice };
    })
    .filter((p) => p.total > 0);
}

/** The most useful next steps, weakest first. */
export function nextSteps(stats: PatternStat[], limit = 3): string[] {
  const weak = stats.filter((p) => p.weak).sort((a, b) => (a.retention ?? 1) - (b.retention ?? 1));
  const thin = stats.filter((p) => !p.weak && p.solved > 0 && p.solved / p.total < 0.5).sort((a, b) => a.solved / a.total - b.solved / b.total);
  const fresh = stats.filter((p) => p.solved === 0);
  return [...weak, ...thin, ...fresh].slice(0, limit).map((p) => `${p.title}: ${p.advice}`);
}

export interface Readiness {
  score: number;
  coverage: number;
  memory: number;
  consistency: number;
}

/** Share of the score from each part. Coverage matters most; memory and showing up keep it honest. */
const WEIGHT = { coverage: 0.5, memory: 0.3, consistency: 0.2 };
const AREA_WEIGHT = { dsa: 0.6, cs: 0.25, sd: 0.15 };

/** A rough 0–100 estimate of how ready you are: what you've covered, what you still remember, and how steadily you study. */
export function readiness(state: State, on = today()): Readiness {
  const areas: Record<string, [number, number]> = {};
  SHEETS.forEach((s) => {
    const p = sheetProgress(s, state);
    const a = (areas[s.area] ??= [0, 0]);
    a[0] += p.done;
    a[1] += p.total;
  });
  const coverage = Object.entries(AREA_WEIGHT).reduce((sum, [area, w]) => {
    const [done, total] = areas[area] ?? [0, 0];
    return sum + (total ? (done / total) * w : 0);
  }, 0);

  const done = Object.values(state.progress).filter((p) => p.status === "done");
  const memory = done.length ? done.reduce((a, p) => a + retention(p, p.doneOn, on), 0) / done.length : 0;

  const active = streaks(state).activeDays;
  let days = 0;
  for (let i = 0; i < 14; i++) if (active.has(addDays(on, -i))) days++;
  const consistency = days / 14;

  // Remembering one problem perfectly isn't readiness, so memory counts only in proportion to what's covered.
  const score = Math.round((coverage * WEIGHT.coverage + memory * coverage * WEIGHT.memory + consistency * WEIGHT.consistency) * 100);
  return { score, coverage, memory, consistency };
}

export interface DailyTargets {
  daysLeft: number;
  problemsLeft: number;
  topicsLeft: number;
  revisionsDue: number;
  problemsPerDay: number;
  topicsPerDay: number;
  revisionsPerDay: number;
}

/** What each remaining day needs, worked out from what's left before the interview. */
export function dailyTargets(state: State, on = today()): DailyTargets {
  const daysLeft = Math.max(0, diffDays(state.settings.targetDate, on));
  let problemsLeft = 0;
  let topicsLeft = 0;
  SHEETS.forEach((s) =>
    s.items.forEach((it) => {
      if (state.progress[it.id]?.status === "done") return;
      if (isProblem(s, it)) problemsLeft++;
      else topicsLeft++;
    })
  );
  const revisionsDue = reviewQueue(state).filter((r) => r.next <= state.settings.targetDate).length;
  const per = (n: number) => (n === 0 ? 0 : Math.ceil(n / Math.max(1, daysLeft)));
  return { daysLeft, problemsLeft, topicsLeft, revisionsDue, problemsPerDay: per(problemsLeft), topicsPerDay: per(topicsLeft), revisionsPerDay: per(revisionsDue) };
}

export interface WeekReview {
  from: string;
  to: string;
  solved: number;
  topics: number;
  reviews: number;
  minutes: number;
  contests: number;
  notes: number;
  activeDays: number;
  energy: number | null;
  mood: number | null;
  wins: string[];
  weakSpots: string[];
  mistakes: MistakeCount[];
}

const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Fills in the week starting on `from` from what you logged. */
export function weekReview(state: State, from = weekStart(), on = today()): WeekReview {
  const to = addDays(from, 6);
  const summaries = daySummaries(state);
  const solvedMap = solvedByDate(state);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const sum = (k: "solved" | "topics" | "reviews" | "minutes" | "contests" | "notes") => dates.reduce((a, d) => a + (summaries.get(d)?.[k] ?? 0), 0);
  const activeDays = dates.filter((d) => {
    const s = summaries.get(d);
    return !!s && s.solved + s.topics + s.reviews + s.contests + s.notes + s.minutes > 0;
  }).length;

  const wins: string[] = [];
  const goalDays = dates.filter((d) => (summaries.get(d)?.solved ?? 0) >= state.settings.dailyProblems).length;
  if (goalDays) wins.push(`Hit your daily goal on ${goalDays} day${goalDays === 1 ? "" : "s"}`);
  const hard = dates.flatMap((d) => solvedMap.get(d) ?? []).filter((e) => e.diff === "H");
  if (hard.length) wins.push(`Solved ${hard.length} hard problem${hard.length === 1 ? "" : "s"}`);
  const reviews = sum("reviews");
  if (reviews) wins.push(`Cleared ${reviews} revision${reviews === 1 ? "" : "s"}`);
  const top = totalsByCategory(state.sessions.filter((s) => s.date <= to), from)[0];
  if (top?.tag.category) wins.push(`Most focused topic: ${top.tag.category}`);
  const upsolved = state.upsolves.filter((u) => u.doneOn && u.doneOn >= from && u.doneOn <= to).length;
  if (upsolved) wins.push(`Upsolved ${upsolved} contest problem${upsolved === 1 ? "" : "s"}`);

  const weakSpots = patternStats(state, to > on ? on : to).filter((p) => p.weak).slice(0, 3).map((p) => `${p.title}: ${p.advice}`);
  const logs = dates.map((d) => state.days[d]);
  return {
    from,
    to,
    solved: sum("solved"),
    topics: sum("topics"),
    reviews,
    minutes: sum("minutes"),
    contests: sum("contests"),
    notes: sum("notes"),
    activeDays,
    energy: average(logs.flatMap((l) => (l?.energy ? [l.energy] : []))),
    mood: average(logs.flatMap((l) => (l?.mood ? [l.mood] : []))),
    wins,
    weakSpots,
    mistakes: topMistakes(state, 3, from, to),
  };
}

export interface LevelRow {
  level: number;
  days: number;
  solved: number;
  minutes: number;
}

/** For each energy or mood level: how many days, and the average done on those days. */
export function outputBy(state: State, field: "energy" | "mood"): LevelRow[] {
  const summaries = daySummaries(state);
  return [1, 2, 3, 4, 5].map((level) => {
    const days = Object.entries(state.days).filter(([, d]) => d[field] === level).map(([date]) => summaries.get(date));
    const n = days.length;
    return {
      level,
      days: n,
      solved: n ? days.reduce((a, d) => a + (d?.solved ?? 0), 0) / n : 0,
      minutes: n ? days.reduce((a, d) => a + (d?.minutes ?? 0), 0) / n : 0,
    };
  });
}
