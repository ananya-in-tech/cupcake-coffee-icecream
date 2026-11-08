import type { DayLog, ItemProgress, State } from "../store/types";

/**
 * Combines the cloud copy with this device's copy the first time you sign in on a device,
 * so nothing logged on either side is lost. After that, sync is last-write-wins.
 */
export function mergeStates(cloud: State, local: State): State {
  return {
    version: 1,
    settings: { ...local.settings, ...cloud.settings, onboarded: true },
    progress: mergeProgress(cloud.progress, local.progress),
    custom: unionById(cloud.custom, local.custom),
    contests: unionById(cloud.contests, local.contests),
    sessions: unionById(cloud.sessions, local.sessions),
    days: mergeDays(cloud.days, local.days),
    timer: local.timer ?? cloud.timer,
    cards: unionById(cloud.cards, local.cards),
    upsolves: unionById(cloud.upsolves, local.upsolves),
  };
}

function unionById<T extends { id: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  a.forEach((x) => map.set(x.id, x));
  b.forEach((x) => map.set(x.id, x)); // this device wins on the same id
  return [...map.values()];
}

const rank = { todo: 0, learning: 1, done: 2 } as const;

function mergeProgress(a: Record<string, ItemProgress>, b: Record<string, ItemProgress>) {
  const out: Record<string, ItemProgress> = { ...a };
  for (const [id, mine] of Object.entries(b)) {
    const theirs = out[id];
    if (!theirs) {
      out[id] = mine;
      continue;
    }
    // Keep the further-along status; on a tie keep whichever has been revised more.
    const pick =
      rank[mine.status] !== rank[theirs.status]
        ? rank[mine.status] > rank[theirs.status] ? mine : theirs
        : (mine.reviews?.length ?? 0) >= (theirs.reviews?.length ?? 0) ? mine : theirs;
    const other = pick === mine ? theirs : mine;
    out[id] = {
      ...pick,
      note: pick.note || other.note,
      link: pick.link || other.link,
      starred: pick.starred || other.starred || undefined,
      mistakes: pick.mistakes ?? other.mistakes,
    };
  }
  return out;
}

function mergeDays(a: Record<string, DayLog>, b: Record<string, DayLog>) {
  const out: Record<string, DayLog> = { ...a };
  for (const [date, mine] of Object.entries(b)) {
    const theirs = out[date];
    if (!theirs) {
      out[date] = mine;
      continue;
    }
    const minutes: DayLog["minutes"] = { ...theirs.minutes };
    for (const [k, v] of Object.entries(mine.minutes)) {
      const key = k as keyof DayLog["minutes"];
      minutes[key] = Math.max(Number(v) || 0, Number(minutes[key]) || 0) || undefined;
    }
    const note = (mine.note ?? "").length >= (theirs.note ?? "").length ? mine.note : theirs.note;
    const notes = [...new Set([...(theirs.notes ?? []), ...(mine.notes ?? [])])];
    out[date] = { minutes, note, energy: mine.energy ?? theirs.energy, mood: mine.mood ?? theirs.mood, notes: notes.length ? notes : undefined };
  }
  return out;
}
