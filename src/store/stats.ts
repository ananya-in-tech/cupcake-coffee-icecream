import { SHEETS, isProblem, lookupItem, type Sheet } from "../data";
import { addDays, today, weekStart } from "./dates";
import { trackedByDate } from "./focus";
import type { Flashcard, State } from "./types";

export interface SolvedEntry {
  key: string;
  title: string;
  where: string;
  diff?: "E" | "M" | "H";
  link?: string;
}

/** Problems solved per date: sheet problems marked done plus problems you logged yourself. */
export function solvedByDate(state: State): Map<string, SolvedEntry[]> {
  const map = new Map<string, SolvedEntry[]>();
  const push = (d: string, e: SolvedEntry) => {
    const list = map.get(d);
    if (list) list.push(e);
    else map.set(d, [e]);
  };
  for (const [id, p] of Object.entries(state.progress)) {
    if (p.status !== "done" || !p.doneOn) continue;
    const hit = lookupItem(id);
    if (!hit || !isProblem(hit.sheet, hit.item)) continue;
    push(p.doneOn, { key: "item:" + id, title: hit.item.title, where: hit.sheet.short, diff: hit.item.diff });
  }
  for (const c of state.custom) push(c.date, { key: "custom:" + c.id, title: c.name, where: c.platform, diff: c.diff, link: c.link });
  return map;
}

/** Concepts and topics finished per date (anything without a difficulty). */
export function topicsByDate(state: State): Map<string, number> {
  const map = new Map<string, number>();
  for (const [id, p] of Object.entries(state.progress)) {
    if (p.status !== "done" || !p.doneOn) continue;
    const hit = lookupItem(id);
    if (hit && !isProblem(hit.sheet, hit.item)) map.set(p.doneOn, (map.get(p.doneOn) ?? 0) + 1);
  }
  return map;
}

export function reviewsByDate(state: State): Map<string, number> {
  const map = new Map<string, number>();
  const add = (d: string) => map.set(d, (map.get(d) ?? 0) + 1);
  Object.values(state.progress).forEach((p) => p.reviews?.forEach(add));
  state.custom.forEach((c) => c.reviews?.forEach(add));
  state.cards.forEach((c) => c.reviews?.forEach(add));
  return map;
}

export interface DaySummary {
  date: string;
  solved: number;
  topics: number;
  reviews: number;
  minutes: number;
  contests: number;
  /** Notes edited. */
  notes: number;
}

export function daySummaries(state: State): Map<string, DaySummary> {
  const solved = solvedByDate(state);
  const topics = topicsByDate(state);
  const reviews = reviewsByDate(state);
  const tracked = trackedByDate(state);
  const dates = new Set<string>([...solved.keys(), ...topics.keys(), ...reviews.keys(), ...Object.keys(state.days), ...tracked.keys()]);
  state.contests.forEach((c) => dates.add(c.date));
  const out = new Map<string, DaySummary>();
  const sum = (m: Partial<Record<string, number>>) => Object.values(m).reduce((a: number, b) => a + (Number(b) || 0), 0);
  dates.forEach((date) => {
    out.set(date, {
      date,
      solved: solved.get(date)?.length ?? 0,
      topics: topics.get(date) ?? 0,
      reviews: reviews.get(date) ?? 0,
      // Timer sessions plus any time typed into the journal by hand.
      minutes: sum(state.days[date]?.minutes ?? {}) + sum(tracked.get(date) ?? {}),
      contests: state.contests.filter((c) => c.date === date).length,
      notes: state.days[date]?.notes?.length ?? 0,
    });
  });
  return out;
}

const isActive = (d?: DaySummary) => !!d && d.solved + d.topics + d.reviews + d.contests + d.notes > 0 || (!!d && d.minutes > 0);

function runs(dates: Set<string>) {
  const t = today();
  let current = 0;
  let s = dates.has(t) ? t : addDays(t, -1);
  while (dates.has(s)) {
    current++;
    s = addDays(s, -1);
  }
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  [...dates].sort().forEach((d) => {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  });
  return { current, best };
}

/** Goal streak: days you hit your daily problem target. Activity streak: days you did anything. */
export function streaks(state: State, summaries = daySummaries(state)) {
  const goal = new Set<string>();
  const active = new Set<string>();
  summaries.forEach((d) => {
    if (d.solved >= state.settings.dailyProblems) goal.add(d.date);
    if (isActive(d)) active.add(d.date);
  });
  return { goal: runs(goal), active: runs(active), goalDays: goal, activeDays: active };
}

export interface DueReview {
  key: string;
  title: string;
  where: string;
  sheetId?: string;
  diff?: "E" | "M" | "H";
  next: string;
  solvedOn: string;
  stage: number;
  conf: number;
  link?: string;
  /** Set for flashcards made from notes. */
  card?: Flashcard;
  /** The sheet item, so its notes can be shown. */
  itemId?: string;
}

export function reviewQueue(state: State): DueReview[] {
  const out: DueReview[] = [];
  for (const [id, p] of Object.entries(state.progress)) {
    if (p.status !== "done" || !p.next) continue;
    const hit = lookupItem(id);
    if (!hit) continue;
    out.push({
      key: "item:" + id,
      title: hit.item.title,
      where: hit.sheet.short + " · " + hit.item.group,
      sheetId: hit.sheet.id,
      diff: hit.item.diff,
      next: p.next,
      solvedOn: p.doneOn ?? p.next,
      stage: p.stage ?? 0,
      conf: p.conf ?? 2,
      link: p.link,
      itemId: id,
    });
  }
  for (const c of state.custom) {
    if (!c.next) continue;
    out.push({ key: "custom:" + c.id, title: c.name, where: c.platform + " · " + c.topic, diff: c.diff, next: c.next, solvedOn: c.date, stage: c.stage ?? 0, conf: c.conf ?? 2, link: c.link });
  }
  for (const c of state.cards) {
    if (!c.next) continue;
    out.push({ key: "card:" + c.id, title: c.front, where: "Flashcard", next: c.next, solvedOn: c.created, stage: c.stage ?? 0, conf: c.conf ?? 2, card: c });
  }
  return out.sort((a, b) => a.next.localeCompare(b.next));
}

export function sheetProgress(sheet: Sheet, state: State) {
  let done = 0;
  let learning = 0;
  const byDiff = { E: [0, 0], M: [0, 0], H: [0, 0] } as Record<"E" | "M" | "H", [number, number]>;
  const sections = sheet.sections.map((sec) => {
    let sd = 0;
    let total = 0;
    sec.groups.forEach((g) =>
      g.items.forEach((it) => {
        total++;
        const st = state.progress[it.id]?.status;
        if (st === "done") sd++;
        if (st === "learning") learning++;
        if (it.diff) {
          byDiff[it.diff][1]++;
          if (st === "done") byDiff[it.diff][0]++;
        }
      })
    );
    done += sd;
    return { title: sec.title, done: sd, total };
  });
  const next = sheet.items.find((it) => state.progress[it.id]?.status !== "done");
  return { done, learning, total: sheet.items.length, sections, byDiff, next };
}

export function areaProgress(state: State) {
  const acc: Record<string, { done: number; total: number }> = {};
  SHEETS.forEach((s) => {
    const p = sheetProgress(s, state);
    acc[s.area] = acc[s.area] ?? { done: 0, total: 0 };
    acc[s.area].done += p.done;
    acc[s.area].total += p.total;
  });
  return acc;
}

export function weekContests(state: State, ws = weekStart()) {
  const we = addDays(ws, 6);
  return state.contests.filter((c) => c.date >= ws && c.date <= we);
}
