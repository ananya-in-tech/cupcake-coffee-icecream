import { isSceneId, sceneAt, type SceneId } from "./scenes";

export type BackgroundMode = "auto" | "manual";

export interface BackgroundPrefs {
  mode: BackgroundMode;
  /** The scene shown in manual mode. Kept while in automatic mode so you can return to it. */
  manualScene: SceneId;
}

export const DEFAULT_PREFS: BackgroundPrefs = { mode: "auto", manualScene: "afternoon" };

/**
 * Turns anything that was stored (or restored from a backup, or synced) into valid preferences.
 * A missing or unrecognised mode or scene falls back to automatic, so the page never depends on bad data.
 */
export function sanitizePrefs(raw: unknown): BackgroundPrefs {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFS };
  const r = raw as Record<string, unknown>;
  const manualScene = isSceneId(r.manualScene) ? r.manualScene : DEFAULT_PREFS.manualScene;
  const mode: BackgroundMode = r.mode === "manual" && isSceneId(r.manualScene) ? "manual" : "auto";
  return { mode, manualScene };
}

/** The scene to show: your choice in manual mode, otherwise whatever the local time says. */
export function resolveScene(prefs: BackgroundPrefs, now: Date): SceneId {
  return prefs.mode === "manual" ? prefs.manualScene : sceneAt(now);
}
