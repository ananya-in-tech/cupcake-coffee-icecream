import { addDays, today } from "./store/dates";
import { reviewQueue, streaks } from "./store/stats";
import type { State } from "./store/types";

export interface Reminder {
  id: string;
  title: string;
  body: string;
  route: string;
}

export interface ContestSoon {
  id: string;
  name: string;
  site: string;
  start: number;
}

/** Evening starts here for streak reminders. */
const STREAK_HOUR = 18;
const CONTEST_WINDOW = 24 * 3_600_000;

/** What's worth telling you about right now. Each reminder's id includes the day, so it only shows once. */
export function pendingReminders(state: State, contests: ContestSoon[], now = Date.now(), on = today()): Reminder[] {
  const s = state.settings;
  const out: Reminder[] = [];
  if (s.remindRevisions) {
    const due = reviewQueue(state).filter((r) => r.next <= on).length;
    if (due) out.push({ id: `due-${on}`, title: `${due} revision${due === 1 ? "" : "s"} due`, body: "A few minutes now keeps them in memory.", route: "revise" });
  }
  if (s.remindContests) {
    for (const c of contests) {
      if (c.start <= now || c.start - now > CONTEST_WINDOW) continue;
      const hours = Math.max(1, Math.round((c.start - now) / 3_600_000));
      out.push({ id: `contest-${c.id}`, title: `${c.name} in ${hours} hour${hours === 1 ? "" : "s"}`, body: `${c.site} · ${new Date(c.start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`, route: "contests" });
    }
  }
  if (s.remindStreak && new Date(now).getHours() >= STREAK_HOUR) {
    const st = streaks(state);
    if (st.active.current > 0 && !st.activeDays.has(on)) {
      out.push({ id: `streak-${on}`, title: `Keep your ${st.active.current}-day streak`, body: "Nothing logged yet today. One problem or revision saves it.", route: "dashboard" });
    }
  }
  return out;
}

export interface PlannedNotification {
  id: number;
  at: number;
  title: string;
  body: string;
  route: string;
}

const MORNING = 9;
const EVENING = 20;
const PLAN_DAYS = 7;
const CONTEST_LEAD = 60 * 60_000;

const at = (date: string, hour: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, hour).getTime();
};
/** A stable id for the phone's scheduler, which wants a 32-bit number. */
const idOf = (key: string) => {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h) % 2_000_000_000;
};

/**
 * The phone's reminder schedule for the next week: revisions due each morning, contests an hour before they start,
 * and an evening nudge when your streak is at risk today. Only what's still ahead of `now`.
 */
export function planNotifications(state: State, contests: ContestSoon[], now = Date.now(), on = today()): PlannedNotification[] {
  const s = state.settings;
  const out: PlannedNotification[] = [];
  const add = (key: string, when: number, title: string, body: string, route: string) => {
    if (when > now) out.push({ id: idOf(key), at: when, title, body, route });
  };
  if (s.remindRevisions) {
    const dates = reviewQueue(state).map((r) => (r.next < on ? on : r.next));
    for (let i = 0; i < PLAN_DAYS; i++) {
      const d = addDays(on, i);
      const due = dates.filter((x) => x <= d).length;
      if (due) add(`due-${d}`, at(d, MORNING), `${due} revision${due === 1 ? "" : "s"} due`, "A few minutes now keeps them in memory.", "revise");
    }
  }
  if (s.remindContests) {
    contests
      .filter((c) => c.start - now < PLAN_DAYS * 864e5)
      .forEach((c) => add(`contest-${c.id}`, c.start - CONTEST_LEAD, `${c.name} starts in an hour`, c.site, "contests"));
  }
  if (s.remindStreak) {
    const st = streaks(state);
    if (st.active.current > 0 && !st.activeDays.has(on)) add(`streak-${on}`, at(on, EVENING), `Keep your ${st.active.current}-day streak`, "Nothing logged yet today. One problem or revision saves it.", "dashboard");
  }
  return out;
}
