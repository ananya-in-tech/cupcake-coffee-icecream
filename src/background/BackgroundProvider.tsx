import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRoute } from "../router";
import { useStore } from "../store/store";
import { createBackgroundController, type BackgroundController } from "./controller";
import { resolveScene, type BackgroundPrefs } from "./prefs";
import type { SceneId } from "./scenes";

interface Value {
  /** The time of day every scene on the site is showing right now. */
  scene: SceneId;
  prefs: BackgroundPrefs;
  /** Show this scene and stay on it, whatever the time. */
  choose(id: SceneId): void;
  /** Go back to following the local clock; the last manual choice is remembered. */
  followClock(): void;
}

const Ctx = createContext<Value | null>(null);

export function useBackground(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBackground must be used inside BackgroundProvider");
  return v;
}

/**
 * Connects the saved preference and the clock to the whole site. The preference lives in the app's settings (so it is
 * saved, synced and backed up like the rest); what is actually showing is worked out from it and the time, never stored.
 */
export function BackgroundProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore();
  const prefs = state.settings.background;
  const route = useRoute();
  const [scene, setScene] = useState<SceneId>(() => resolveScene(prefs, new Date()));
  const ctl = useRef<BackgroundController | null>(null);
  const latest = useRef(prefs);
  latest.current = prefs;

  // One controller for the life of the page. It owns the timer and the resume listeners.
  useEffect(() => {
    const c = createBackgroundController(latest.current);
    ctl.current = c;
    setScene(c.current());
    const off = c.subscribe(() => setScene(c.current()));
    return () => {
      off();
      c.dispose();
      ctl.current = null;
    };
  }, []);

  // A changed preference (here, in another tab, restored from a backup, or synced) applies at once.
  useEffect(() => {
    const c = ctl.current;
    if (!c) return;
    c.setPrefs(prefs);
    setScene(c.current());
  }, [prefs.mode, prefs.manualScene]); // eslint-disable-line react-hooks/exhaustive-deps

  // Moving between pages re-checks the clock.
  useEffect(() => {
    ctl.current?.refresh();
  }, [route]);

  const choose = useCallback((id: SceneId) => dispatch({ type: "settings", patch: { background: { mode: "manual", manualScene: id } } }), [dispatch]);
  const followClock = useCallback(() => dispatch({ type: "settings", patch: { background: { mode: "auto", manualScene: latest.current.manualScene } } }), [dispatch]);

  const value = useMemo<Value>(() => ({ scene, prefs, choose, followClock }), [scene, prefs, choose, followClock]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
