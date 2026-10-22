import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useNow } from "./ui";
import { useMusic } from "./Music";
import { navigate } from "../router";
import { url } from "../paths";
import { fmtClock, tagLabel } from "../store/focus";
import { timerElapsed, useStore } from "../store/store";
import type { RunningTimer } from "../store/types";

/** Chromium's Document Picture-in-Picture: a small window that stays above every other app. */
interface DocumentPiP {
  requestWindow(opts: { width: number; height: number }): Promise<Window>;
  window: Window | null;
}
const pipApi = (): DocumentPiP | undefined => (window as unknown as { documentPictureInPicture?: DocumentPiP }).documentPictureInPicture;
export const canFloatOnTop = () => typeof window !== "undefined" && !!pipApi();

interface Actions {
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: () => void;
  open: () => void;
  /** Pop out to the always-on-top window, or back into the page. */
  float?: () => void;
  close?: () => void;
}

/**
 * The floating mini player for a running focus session: time, topic and the controls you reach for most,
 * on every page. It can also pop out into its own window that stays above other apps.
 */
export default function MiniTimer() {
  const { state, dispatch } = useStore();
  const music = useMusic();
  const t = state.timer;
  const { miniTimer, miniTimerOnTop } = state.settings;
  const [hiddenFor, setHiddenFor] = useState<number | null>(null);
  const [pip, setPip] = useState<Window | null>(null);
  const pipRoot = useRef<Root | null>(null);
  const lastStart = useRef(t?.startedAt);
  const wasOnTop = useRef(miniTimerOnTop);
  // The always-on-top window only exists while a session runs and both mini timer settings are on.
  const onTop = !!t && miniTimer && miniTimerOnTop && canFloatOnTop();

  const actions: Actions = {
    pause: () => dispatch({ type: "pauseTimer" }),
    resume: () => dispatch({ type: "resumeTimer" }),
    stop: () => dispatch({ type: "stopTimer" }),
    // Start the same topic again from zero, without saving the time so far.
    reset: () => {
      if (!t) return;
      dispatch({ type: "discardTimer" });
      dispatch({ type: "startTimer", tag: t, target: t.target });
    },
    open: () => {
      window.focus();
      navigate("focus");
    },
  };

  const closePip = useCallback(() => pip?.close(), [pip]);

  const openPip = useCallback(async () => {
    const api = pipApi();
    if (!api || api.window) return;
    try {
      const w = await api.requestWindow({ width: 320, height: 176 });
      // Bring the page's styles and theme across so the window looks like the rest of the site.
      document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => w.document.head.appendChild(n.cloneNode(true)));
      w.document.title = "Focus timer";
      w.document.body.className = "pip-body";
      const host = w.document.createElement("div");
      w.document.body.appendChild(host);
      pipRoot.current = createRoot(host);
      w.addEventListener("pagehide", () => {
        // The window can close while React is rendering (from the effect below), so unmount once that's done.
        const root = pipRoot.current;
        pipRoot.current = null;
        setTimeout(() => root?.unmount());
        setPip(null);
      });
      setPip(w);
    } catch {
      // The browser refused (usually no recent click). The mini player stays in the page.
    }
  }, []);

  // A new session brings the mini player back, and pops it out on top when that's switched on.
  // Switching "on top" on during a session pops it out straight away.
  useEffect(() => {
    const started = !!t && t.startedAt !== lastStart.current;
    const switchedOn = miniTimerOnTop && !wasOnTop.current;
    lastStart.current = t?.startedAt;
    wasOnTop.current = miniTimerOnTop;
    if (started) setHiddenFor(null);
    if (onTop && (started || switchedOn)) openPip();
  }, [t, miniTimerOnTop, onTop, openPip]);

  // Close the window once the session ends or either setting is switched off.
  useEffect(() => {
    if (!onTop && pip) pip.close();
  }, [onTop, pip]);

  // Keep the popped-out window's theme in step with the page.
  useEffect(() => {
    if (!pip) return;
    const theme = document.documentElement.getAttribute("data-theme");
    if (theme) pip.document.documentElement.setAttribute("data-theme", theme);
    else pip.document.documentElement.removeAttribute("data-theme");
  }, [pip, state.settings.theme]);

  // The popped-out window is a separate document, so it gets its own React root, re-rendered as the timer changes.
  useEffect(() => {
    if (!pip || !t) return;
    pipRoot.current?.render(<MiniTimerCard timer={t} actions={{ ...actions, float: closePip }} floating />);
  });

  if (!t || !miniTimer || pip || hiddenFor === t.startedAt) return null;
  return <MiniTimerCard timer={t} aboveDock={music.docked} actions={{ ...actions, float: onTop ? openPip : undefined, close: () => setHiddenFor(t.startedAt) }} />;
}

function MiniTimerCard({ timer: t, actions: a, floating, aboveDock }: { timer: RunningTimer; actions: Actions; floating?: boolean; aboveDock?: boolean }) {
  const now = useNow(!t.pausedAt);
  const ms = timerElapsed(t, now);
  const paused = !!t.pausedAt;
  const pct = t.target ? Math.min(100, (ms / (t.target * 60000)) * 100) : null;

  return (
    <section className={"mini-timer" + (floating ? " floating" : "") + (aboveDock ? " above-dock" : "") + (paused ? " paused" : "")} aria-label="Focus timer">
      <div className="mini-top">
        <span className="dot-live" aria-hidden="true" />
        <span className="mini-tag" title={tagLabel(t, true)}>{tagLabel(t)}</span>
        {a.float && (
          <button type="button" className="icon-btn" onClick={a.float} aria-label={floating ? "Put back in the page" : "Keep on top of other apps"} title={floating ? "Put back in the page" : "Keep on top of other apps"}>
            {floating ? <PopInIcon /> : <PopOutIcon />}
          </button>
        )}
        {a.close && <button type="button" className="icon-btn" onClick={a.close} aria-label="Hide the mini timer" title="Hide until the next session">×</button>}
      </div>
      <div className="mini-clock num">
        {fmtClock(ms)}
        {t.target ? <small> / {t.target}m</small> : null}
      </div>
      {pct !== null && <div className="meter mini-meter"><i style={{ width: `${pct}%` }} /></div>}
      <div className="mini-actions">
        {paused ? (
          <button type="button" className="btn sm primary" onClick={a.resume}>▶ Resume</button>
        ) : (
          <button type="button" className="btn sm primary" onClick={a.pause}>❚❚ Pause</button>
        )}
        <button type="button" className="btn sm" onClick={a.stop} title="Stop and save the session">■ Save</button>
        <button type="button" className="btn sm" onClick={a.reset} title="Start this topic again from zero">↺ Reset</button>
        {floating ? (
          <button type="button" className="btn sm" onClick={a.open} title="Open the Focus page">Focus</button>
        ) : (
          <a className="btn sm" href={url("focus")} title="Open the Focus page">Focus</a>
        )}
      </div>
    </section>
  );
}

/* Pixel icons on a 9 × 9 grid. */
const iconProps = { width: 14, height: 14, viewBox: "0 0 9 9", fill: "currentColor", shapeRendering: "crispEdges" as const, "aria-hidden": true };
const PopOutIcon = () => <svg {...iconProps}><path d="M0 2h4v1H1v5h5V5h1v4H0zM5 0h4v4H8V1H5zM7 1h1v1H7zM6 2h1v1H6zM5 3h1v1H5zM4 4h1v1H4z" /></svg>;
const PopInIcon = () => <svg {...iconProps}><path d="M0 0h9v1H0zM0 8h9v1H0zM0 1h1v7H0zM8 1h1v7H8zM3 4h1v2h2v1H3zM4 5h1v1H4zM5 4h1v1H5zM6 3h1v1H6z" /></svg>;
