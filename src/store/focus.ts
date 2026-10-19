import { SHEETS, sheetById, type Sheet } from "../data";
import type { FocusSession, FocusTag, State, StudyArea } from "./types";

export const AREA_LABEL: Record<StudyArea, string> = {
  dsa: "DSA",
  cs: "CS subjects",
  sd: "System design",
  contest: "Contest / mock",
};

/** The categories you can tag time with inside a sheet: its sections, or its groups when it has only one section. */
export function categoriesFor(sheet: Sheet): string[] {
  return sheet.sections.length > 1 ? sheet.sections.map((s) => s.title) : sheet.sections.flatMap((s) => s.groups.map((g) => g.title));
}

export const sheetsForArea = (area: StudyArea) => SHEETS.filter((s) => s.area === area);

/** "DSA › Binary search", "OS › Deadlock", or just the area name. */
export function tagLabel(tag: FocusTag, withArea = false): string {
  const sheet = tag.sheetId ? sheetById(tag.sheetId) : undefined;
  const parts: string[] = [];
  if (withArea || !sheet) parts.push(AREA_LABEL[tag.area]);
  if (sheet && sheet.short !== parts[0]) parts.push(sheet.short);
  if (tag.category) parts.push(tag.category);
  const base = parts.join(" › ");
  return tag.label ? `${base} · ${tag.label}` : base;
}

/** Tracked minutes per date and area. */
export function trackedByDate(state: State): Map<string, Partial<Record<StudyArea, number>>> {
  const map = new Map<string, Partial<Record<StudyArea, number>>>();
  for (const s of state.sessions) {
    const day = map.get(s.date) ?? {};
    day[s.area] = (day[s.area] ?? 0) + s.minutes;
    map.set(s.date, day);
  }
  return map;
}

export interface CategoryTotal {
  key: string;
  tag: FocusTag;
  minutes: number;
  sessions: number;
}

/** Total time per area › sheet › category for sessions on or after `from`. */
export function totalsByCategory(sessions: FocusSession[], from = ""): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>();
  for (const s of sessions) {
    if (s.date < from) continue;
    const key = [s.area, s.sheetId ?? "", s.category ?? ""].join("|");
    const cur = map.get(key) ?? { key, tag: { area: s.area, sheetId: s.sheetId, category: s.category }, minutes: 0, sessions: 0 };
    cur.minutes += s.minutes;
    cur.sessions += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.minutes - a.minutes);
}

/** Minutes tracked against each category of one sheet. */
export function sheetCategoryMinutes(state: State, sheetId: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of state.sessions) {
    if (s.sheetId !== sheetId) continue;
    const k = s.category ?? "";
    map.set(k, (map.get(k) ?? 0) + s.minutes);
  }
  return map;
}

export const fmtMinutes = (m: number) => {
  if (m < 60) return `${Math.round(m)}m`;
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return r ? `${h}h ${r}m` : `${h}h`;
};

export const fmtClock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
