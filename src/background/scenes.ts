/**
 * The eight times of day, and the one place that decides which applies when.
 * To change the schedule, edit `DAY` below: nothing else needs to know the boundaries.
 */

export const SCENE_IDS = ["before-dawn", "dawn", "morning", "afternoon", "before-dusk", "dusk", "evening", "night"] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export interface SceneInfo {
  id: SceneId;
  label: string;
  /** Local time the scene begins, "HH:MM". It lasts until the next scene begins. */
  start: string;
}

/** In time order, starting at the first boundary of the day. The last entry runs past midnight into the first. */
export const DAY: readonly SceneInfo[] = [
  { id: "before-dawn", label: "Before dawn", start: "03:00" },
  { id: "dawn", label: "Dawn", start: "06:00" },
  { id: "morning", label: "Morning", start: "07:00" },
  { id: "afternoon", label: "Afternoon", start: "11:00" },
  { id: "before-dusk", label: "Before dusk", start: "15:00" },
  { id: "dusk", label: "Dusk", start: "16:00" },
  { id: "evening", label: "Evening", start: "18:00" },
  { id: "night", label: "Night", start: "19:00" },
];

export const sceneLabel = (id: SceneId) => DAY.find((s) => s.id === id)?.label ?? id;
export const isSceneId = (v: unknown): v is SceneId => typeof v === "string" && (SCENE_IDS as readonly string[]).includes(v);

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const STARTS = DAY.map((s) => ({ id: s.id, start: minutesOf(s.start) }));

/** "03:00 to 06:00" for a scene, for display. */
export function sceneRange(id: SceneId): string {
  const i = DAY.findIndex((s) => s.id === id);
  return `${DAY[i].start} to ${DAY[(i + 1) % DAY.length].start}`;
}

/** The scene for a local time. Uses the hour and minute of `now`, so it follows the viewer's own clock. */
export function sceneAt(now: Date): SceneId {
  const m = now.getHours() * 60 + now.getMinutes();
  let current = STARTS[STARTS.length - 1].id; // before the first boundary of the day, the last scene is still running
  for (const s of STARTS) if (s.start <= m) current = s.id;
  return current;
}

/** The next moment, after `now`, at which the scene changes. */
export function nextBoundary(now: Date): Date {
  const m = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + now.getMilliseconds() / 60000;
  const next = STARTS.find((s) => s.start > m);
  const at = next ? next.start : STARTS[0].start;
  // Build the time from calendar parts so a daylight-saving change can't shift it.
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + (next ? 0 : 1), Math.floor(at / 60), at % 60, 0, 0);
}
