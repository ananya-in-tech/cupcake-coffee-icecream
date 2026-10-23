import { createContext, useContext, useEffect, useReducer, type ReactNode } from "react";
import { migrateItemId } from "../data";
import { addDays, today, ymd } from "./dates";
import { safeLink } from "./links";
import type { Confidence, Contest, CustomProblem, DayLog, FocusSession, FocusTag, ItemProgress, Review, RunningTimer, Settings, State, Status } from "./types";

const STORAGE_KEY = "prep-ledger:v1";

/** Days until the next revision, by confidence. Cumulatively that is day 2, 7 and 21 for a shaky solve. */
export const REVIEW_GAPS: Record<Confidence, number[]> = { 1: [2, 5, 14], 2: [7, 14], 3: [] };

export const defaultState = (): State => ({
  version: 1,
  settings: {
    name: "",
    targetDate: addDays(today(), 180),
    startDate: today(),
    dailyProblems: 3,
    weeklyContests: 1,
    theme: "system",
    onboarded: false,
    spotifyUrl: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ",
    spotifyName: "Deep Focus",
    musicWithTimer: true,
    miniTimer: true,
    miniTimerOnTop: false,
  },
  progress: {},
  custom: [],
  contests: [],
  days: {},
  sessions: [],
  timer: null,
});

/** Milliseconds of focused (unpaused) time on a running timer. */
export const timerElapsed = (t: RunningTimer, now = Date.now()) =>
  Math.max(0, now - t.startedAt - t.pausedMs - (t.pausedAt ? now - t.pausedAt : 0));

const tagOf = (t: FocusTag): FocusTag => ({ area: t.area, sheetId: t.sheetId || undefined, category: t.category || undefined, label: t.label?.trim() || undefined });

function finishTimer(state: State, note?: string): State {
  const t = state.timer;
  if (!t) return state;
  const minutes = Math.round(timerElapsed(t) / 60000);
  if (minutes < 1) return { ...state, timer: null };
  const session: FocusSession = { ...tagOf(t), id: uid(), date: ymd(new Date(t.startedAt)), start: t.startedAt, minutes, note: note?.trim() || undefined };
  return { ...state, timer: null, sessions: [...state.sessions, session] };
}

export function schedule(from: string, conf: Confidence, stage = 0): Review {
  const gaps = REVIEW_GAPS[conf];
  return { conf, stage, next: stage < gaps.length ? addDays(from, gaps[stage]) : null };
}

export type Action =
  | { type: "toggleProblem"; id: string }
  | { type: "setStatus"; id: string; status: Status }
  | { type: "setConf"; id: string; conf: Confidence }
  | { type: "patchItem"; id: string; patch: Partial<ItemProgress> }
  | { type: "review"; key: string; result: "good" | "again" }
  | { type: "addCustom"; problem: Omit<CustomProblem, "id" | "stage" | "next"> & { conf: Confidence } }
  | { type: "deleteCustom"; id: string }
  | { type: "addContest"; contest: Omit<Contest, "id"> }
  | { type: "updateContest"; contest: Contest }
  | { type: "deleteContest"; id: string }
  | { type: "setDay"; date: string; patch: Partial<DayLog> }
  | { type: "startTimer"; tag: FocusTag; target?: number }
  | { type: "pauseTimer" }
  | { type: "resumeTimer" }
  | { type: "retagTimer"; tag: FocusTag; target?: number }
  | { type: "stopTimer"; note?: string }
  | { type: "discardTimer" }
  | { type: "addSession"; session: Omit<FocusSession, "id"> }
  | { type: "deleteSession"; id: string }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "replace"; state: State };

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function withItem(state: State, id: string, fn: (p: ItemProgress) => ItemProgress | null): State {
  const progress = { ...state.progress };
  const next = fn(progress[id] ?? { status: "todo" });
  if (next === null || (next.status === "todo" && !next.note && !next.starred && !next.link)) delete progress[id];
  else progress[id] = next;
  return { ...state, progress };
}

function markDone(p: ItemProgress, conf: Confidence = p.conf ?? 2): ItemProgress {
  const t = today();
  return { ...p, status: "done", doneOn: p.doneOn && p.status === "done" ? p.doneOn : t, ...schedule(t, conf) };
}
function clearDone(p: ItemProgress): ItemProgress {
  const { doneOn: _d, conf: _c, stage: _s, next: _n, reviews: _r, ...rest } = p;
  return { ...rest, status: "todo" };
}

export function reducer(state: State, a: Action): State {
  switch (a.type) {
    case "toggleProblem":
      return withItem(state, a.id, (p) => (p.status === "done" ? clearDone(p) : markDone(p)));
    case "setStatus":
      return withItem(state, a.id, (p) => {
        if (a.status === "done") return markDone(p);
        const base = p.status === "done" ? clearDone(p) : p;
        return { ...base, status: a.status };
      });
    case "setConf":
      return withItem(state, a.id, (p) => ({ ...p, ...schedule(p.doneOn ?? today(), a.conf) }));
    case "patchItem":
      return withItem(state, a.id, (p) => ({ ...p, ...a.patch }));
    case "review": {
      const [kind, id] = [a.key.slice(0, a.key.indexOf(":")), a.key.slice(a.key.indexOf(":") + 1)];
      const t = today();
      const apply = <T extends Review>(r: T): T => {
        const reviews = [...(r.reviews ?? []), t];
        if (a.result === "again") return { ...r, reviews, ...schedule(t, 1, 0) };
        const conf = r.conf ?? 2;
        const stage = (r.stage ?? 0) + 1;
        const gaps = REVIEW_GAPS[conf];
        return { ...r, reviews, stage, next: stage < gaps.length ? addDays(t, gaps[stage]) : null };
      };
      if (kind === "item") return withItem(state, id, apply);
      return { ...state, custom: state.custom.map((c) => (c.id === id ? apply(c) : c)) };
    }
    case "addCustom":
      return { ...state, custom: [...state.custom, { ...a.problem, id: uid(), ...schedule(a.problem.date, a.problem.conf) }] };
    case "deleteCustom":
      return { ...state, custom: state.custom.filter((c) => c.id !== a.id) };
    case "addContest":
      return { ...state, contests: [...state.contests, { ...a.contest, id: uid() }] };
    case "updateContest":
      return { ...state, contests: state.contests.map((c) => (c.id === a.contest.id ? a.contest : c)) };
    case "deleteContest":
      return { ...state, contests: state.contests.filter((c) => c.id !== a.id) };
    case "setDay": {
      const day = { ...(state.days[a.date] ?? { minutes: {} }), ...a.patch };
      return { ...state, days: { ...state.days, [a.date]: day } };
    }
    case "startTimer": {
      // Starting a new focus while one is running saves the running one first.
      const saved = finishTimer(state);
      return { ...saved, timer: { ...tagOf(a.tag), startedAt: Date.now(), pausedMs: 0, pausedAt: null, target: a.target } };
    }
    case "pauseTimer":
      return state.timer && !state.timer.pausedAt ? { ...state, timer: { ...state.timer, pausedAt: Date.now() } } : state;
    case "resumeTimer": {
      const t = state.timer;
      if (!t || !t.pausedAt) return state;
      return { ...state, timer: { ...t, pausedMs: t.pausedMs + (Date.now() - t.pausedAt), pausedAt: null } };
    }
    case "retagTimer":
      return state.timer ? { ...state, timer: { ...state.timer, ...tagOf(a.tag), target: a.target } } : state;
    case "stopTimer":
      return finishTimer(state, a.note);
    case "discardTimer":
      return { ...state, timer: null };
    case "addSession":
      return { ...state, sessions: [...state.sessions, { ...a.session, ...tagOf(a.session), id: uid() }] };
    case "deleteSession":
      return { ...state, sessions: state.sessions.filter((s) => s.id !== a.id) };
    case "settings":
      return { ...state, settings: { ...state.settings, ...a.patch } };
    case "replace":
      return a.state;
  }
}

/** True once anything has been logged: progress, sessions, contests, extra problems or journal days. */
export const hasData = (s: Pick<State, "progress" | "sessions" | "contests" | "custom" | "days">) =>
  Object.keys(s.progress).length > 0 || s.sessions.length > 0 || s.contests.length > 0 || s.custom.length > 0 || Object.keys(s.days).length > 0;

/** Accepts anything that looks like an exported backup and fills in missing fields. */
export function normalize(raw: unknown): State {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<State>;
  const progress: Record<string, ItemProgress> = {};
  // Carry progress over to renamed items and drop items that no longer exist.
  Object.entries(r.progress ?? {}).forEach(([id, p]) => {
    const to = migrateItemId(id);
    if (to && p && typeof p === "object" && !progress[to]) progress[to] = withSafeLink(p);
  });
  // DSA used to be two sheets; time logged against either now belongs to the merged one.
  const sessions = (Array.isArray(r.sessions) ? r.sessions : []).map((s) =>
    s.sheetId === "a2z" || s.sheetId === "gfg-dsa" ? { ...s, sheetId: "dsa", category: undefined } : s
  );
  const timer = r.timer && typeof r.timer === "object" && typeof r.timer.startedAt === "number" ? r.timer : null;
  if (timer && (timer.sheetId === "a2z" || timer.sheetId === "gfg-dsa")) Object.assign(timer, { sheetId: "dsa", category: undefined });
  // A backup or synced copy can come from anywhere, so links are checked again here, not only when typed.
  const custom = (Array.isArray(r.custom) ? r.custom : []).filter((c) => c && typeof c === "object").map(withSafeLink);
  // Anyone who already has data has used the app, so skip the landing page for them.
  const used = hasData({ progress, sessions, contests: Array.isArray(r.contests) ? r.contests : [], custom, days: {} });
  return {
    version: 1,
    settings: { ...base.settings, ...(r.settings ?? {}), onboarded: r.settings?.onboarded ?? used },
    progress,
    custom,
    contests: Array.isArray(r.contests) ? r.contests : [],
    days: r.days && typeof r.days === "object" ? r.days : {},
    sessions,
    timer,
  };
}

/** Keeps a stored link only if it's a web address; drops it otherwise. */
function withSafeLink<T extends { link?: string }>(x: T): T {
  const link = safeLink(x.link);
  if (link === x.link) return x;
  const { link: _dropped, ...rest } = x;
  return (link ? { ...rest, link } : rest) as T;
}

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalize(JSON.parse(raw)) : defaultState();
  } catch {
    return defaultState();
  }
}

const Ctx = createContext<{ state: State; dispatch: (a: Action) => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        /* storage full or blocked: the export button still works */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [state]);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          dispatch({ type: "replace", state: normalize(JSON.parse(e.newValue)) });
        } catch {
          /* ignore malformed writes */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}
