import { nextBoundary, type SceneId } from "./scenes";
import { DEFAULT_PREFS, resolveScene, type BackgroundPrefs } from "./prefs";

/** Just the parts of the browser the controller uses, so tests can supply their own. */
export interface Env {
  now(): Date;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
  /** Fires when the page becomes visible, is restored from the back/forward cache, or the window regains focus. */
  onResume(fn: () => void): () => void;
}

export const browserEnv: Env = {
  now: () => new Date(),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
  onResume(fn) {
    const onVisible = () => {
      if (document.visibilityState === "visible") fn();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", fn);
    window.addEventListener("focus", fn);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", fn);
      window.removeEventListener("focus", fn);
    };
  },
};

export interface BackgroundController {
  /** The scene that should be showing right now. */
  current(): SceneId;
  /** Listen for changes of scene. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Use new preferences. In automatic mode this recalculates from the clock straight away. */
  setPrefs(prefs: BackgroundPrefs): void;
  /** Recalculate from the clock: after navigation, waking from sleep, or a clock change. */
  refresh(): void;
  /** Stop the timer and remove every listener. */
  dispose(): void;
}

/**
 * Decides which scene is showing. In automatic mode it follows the local clock: it sets one timer for the next
 * boundary and, because timers can't be trusted across sleep, recalculates from the real clock whenever the page
 * resumes. In manual mode it sets no timer at all. There is no polling.
 */
export function createBackgroundController(initial: BackgroundPrefs = DEFAULT_PREFS, env: Env = browserEnv): BackgroundController {
  let prefs = initial;
  let scene = resolveScene(prefs, env.now());
  let timer: unknown = null;
  let disposed = false;
  const listeners = new Set<() => void>();

  const clear = () => {
    if (timer !== null) env.clearTimeout(timer);
    timer = null;
  };

  const schedule = () => {
    clear();
    if (disposed || prefs.mode !== "auto") return;
    const now = env.now();
    // A tiny cushion so the timer never fires a hair before the boundary and picks the old scene again.
    const wait = Math.max(1000, nextBoundary(now).getTime() - now.getTime() + 50);
    timer = env.setTimeout(() => {
      timer = null;
      refresh();
    }, wait);
  };

  const refresh = () => {
    if (disposed) return;
    const next = resolveScene(prefs, env.now());
    if (next !== scene) {
      scene = next;
      listeners.forEach((l) => l());
    }
    schedule();
  };

  const offResume = env.onResume(refresh);
  schedule();

  return {
    current: () => scene,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setPrefs(next) {
      prefs = next;
      refresh();
    },
    refresh,
    dispose() {
      disposed = true;
      clear();
      offResume();
      listeners.clear();
    },
  };
}
