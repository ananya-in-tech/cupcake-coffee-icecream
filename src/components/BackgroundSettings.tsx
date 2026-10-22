import { useEffect, useRef } from "react";
import { useBackground } from "../background/BackgroundProvider";
import { DAY, sceneLabel, sceneRange, type SceneId } from "../background/scenes";
import { renderPreview } from "../pixel/world";
import { paletteFor } from "../pixel/world/palettes";

const PREVIEW_W = 240;
const PREVIEW_H = 135;

/* Previews are painted from the scene itself, one at a time while the browser is idle, and kept for next time. */
const previews = new Map<SceneId, HTMLCanvasElement>();
const queue: (() => void)[] = [];
let pumping = false;
const idle = (cb: () => void) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(cb, { timeout: 400 }) : window.setTimeout(cb, 40));
function enqueue(job: () => void) {
  queue.push(job);
  if (pumping) return;
  pumping = true;
  const pump = () => {
    const next = queue.shift();
    if (!next) {
      pumping = false;
      return;
    }
    next();
    idle(pump);
  };
  idle(pump);
}

function ScenePreview({ id }: { id: SceneId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let alive = true;
    const show = (src: HTMLCanvasElement) => {
      if (!alive) return;
      canvas.getContext("2d")!.drawImage(src, 0, 0);
      canvas.dataset.ready = "1";
    };
    const hit = previews.get(id);
    if (hit) show(hit);
    else
      enqueue(() => {
        const made = previews.get(id) ?? renderPreview(id, PREVIEW_W, PREVIEW_H);
        previews.set(id, made);
        show(made);
      });
    return () => {
      alive = false;
    };
  }, [id]);
  // Until it is painted, a strip of the sky's own colours stands in.
  const sky = paletteFor(id).sky;
  return <canvas ref={ref} width={PREVIEW_W} height={PREVIEW_H} className="scene-preview" aria-hidden="true" style={{ background: `linear-gradient(${sky.join(",")})` }} />;
}

export default function BackgroundSettings() {
  const { scene, prefs, choose, followClock } = useBackground();
  const auto = prefs.mode === "auto";
  const group = useRef<HTMLDivElement>(null);

  // Arrow keys move between the scenes, as in any group of radio buttons.
  const onKey = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const step = keys[e.key];
    if (!step) return;
    e.preventDefault();
    const i = DAY.findIndex((d) => d.id === scene);
    const next = DAY[(i + step + DAY.length) % DAY.length].id;
    choose(next);
    window.requestAnimationFrame(() => group.current?.querySelector<HTMLButtonElement>(`[data-card="${next}"]`)?.focus());
  };

  return (
    <section className="panel" aria-labelledby="bg-h">
      <h2 id="bg-h">Background &amp; Appearance</h2>
      <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
        The valley changes with the time of day. Follow your device's clock, or pick the moment you like and keep it.
      </p>

      <div className="field">
        <span id="bg-mode-l">Background mode</span>
        <div className="seg" role="radiogroup" aria-labelledby="bg-mode-l">
          <button type="button" role="radio" aria-checked={auto} aria-pressed={auto} onClick={followClock}>Automatic · Follow local time</button>
          <button type="button" role="radio" aria-checked={!auto} aria-pressed={!auto} onClick={() => choose(prefs.manualScene)}>Manual · Choose my background</button>
        </div>
      </div>

      <div className="small" role="status" aria-live="polite">
        {auto ? (
          <>Following your clock. It is <b>{sceneLabel(scene)}</b> ({sceneRange(scene)}), and the scene changes at {DAY[(DAY.findIndex((d) => d.id === scene) + 1) % DAY.length].start}.</>
        ) : (
          <>Showing <b>{sceneLabel(scene)}</b> all day. Your choice is kept until you switch back to automatic.</>
        )}
      </div>

      <div ref={group} className="scene-grid" role="radiogroup" aria-label="Background scene" onKeyDown={onKey}>
        {DAY.map((d) => {
          const selected = d.id === scene;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={selected && !auto}
              aria-label={`${d.label}, ${sceneRange(d.id)}${selected ? (auto ? ", showing now" : ", selected") : ""}`}
              data-card={d.id}
              data-state={selected ? (auto ? "now" : "chosen") : undefined}
              tabIndex={selected ? 0 : -1}
              className="scene-card"
              onClick={() => choose(d.id)}
            >
              <ScenePreview id={d.id} />
              <span className="scene-name">{d.label}</span>
              <span className="scene-time">{sceneRange(d.id)}</span>
              {selected && <span className="scene-badge">{auto ? "Now" : "Chosen"}</span>}
            </button>
          );
        })}
      </div>

      {!auto && (
        <div>
          <button type="button" className="btn primary" onClick={followClock}>Use automatic background</button>
        </div>
      )}
    </section>
  );
}
