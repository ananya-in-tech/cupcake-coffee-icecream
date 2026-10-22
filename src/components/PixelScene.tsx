import { useEffect, useRef } from "react";
import { useBackground } from "../background/BackgroundProvider";
import type { SceneId } from "../background/scenes";
import { DH, DW, getWorld, type World } from "../pixel/world";

/** Milliseconds per animation frame: a low frame rate reads as pixel art rather than smooth motion. */
const FRAME_MS = 70;
/** The crossfade when the time of day changes. */
const FADE_MS = 900;
/** The pixel size is never smaller than this, so the art stays chunky on every screen. */
const MIN_PIXEL = 3;

export type SceneKind = "hero" | "band" | "strip";

/**
 * A window onto the valley: it fills its parent, showing the part of the scene around `focus`
 * (x, y as fractions of what is cropped off), at a whole-number pixel size so every pixel stays square.
 * The scene is the time of day chosen for the whole site, and it moves by itself; the pointer does nothing to it.
 * It pauses when off screen and holds still for people who prefer reduced motion.
 */
export default function PixelScene({ kind, focus = [0.55, 0.6], className }: { kind: SceneKind; focus?: [number, number]; className?: string }) {
  const { scene } = useBackground();
  const ref = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SceneId>(scene);
  const api = useRef<{ setScene: (id: SceneId) => void } | null>(null);
  const fx = focus[0], fy = focus[1];

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !parent || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let world: World = getWorld(sceneRef.current);
    let from: World | null = null;
    let fadeStart = 0;
    let buffer: HTMLCanvasElement | null = null;
    let W = 0, H = 0, ox = 0, oy = 0;
    let visible = true;
    let raf = 0;
    let lastFrame = -1;

    const layout = () => {
      const r = parent.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const s = Math.max(MIN_PIXEL, Math.ceil(Math.max(r.width / DW, r.height / DH)));
      const nw = Math.min(DW, Math.ceil(r.width / s));
      const nh = Math.min(DH, Math.ceil(r.height / s));
      canvas.style.width = nw * s + "px";
      canvas.style.height = nh * s + "px";
      ox = Math.round((DW - nw) * fx);
      oy = Math.round((DH - nh) * fy);
      if (nw !== W || nh !== H) {
        W = nw;
        H = nh;
        canvas.width = W;
        canvas.height = H;
        buffer = null;
      }
      lastFrame = -1;
      draw(performance.now());
    };

    const render = (target: CanvasRenderingContext2D, w: World, f: number) => {
      target.setTransform(1, 0, 0, 1, -ox, -oy);
      w.draw(target, f);
      target.setTransform(1, 0, 0, 1, 0, 0);
    };

    const draw = (now: number) => {
      if (!W) return;
      // Reduced motion shows one still frame, with the warrior mid-bridge.
      const f = reduce.matches ? 50 : Math.floor(now / FRAME_MS);
      const fading = from && now - fadeStart < FADE_MS && !reduce.matches;
      if (f === lastFrame && !fading) return;
      lastFrame = f;
      if (fading && from) {
        render(ctx, from, f);
        if (!buffer) {
          buffer = document.createElement("canvas");
          buffer.width = W;
          buffer.height = H;
        }
        const b = buffer.getContext("2d")!;
        render(b, world, f);
        ctx.globalAlpha = Math.min(1, (now - fadeStart) / FADE_MS);
        ctx.drawImage(buffer, 0, 0);
        ctx.globalAlpha = 1;
      } else {
        from = null;
        render(ctx, world, f);
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || reduce.matches) return;
      draw(now);
    };

    api.current = {
      setScene(id) {
        if (id === world.id) return;
        from = world;
        world = getWorld(id);
        fadeStart = performance.now();
        lastFrame = -1;
        draw(fadeStart);
      },
    };

    const ro = new ResizeObserver(layout);
    ro.observe(parent);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    const onMotion = () => layout();
    reduce.addEventListener("change", onMotion);
    layout();
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      reduce.removeEventListener("change", onMotion);
      api.current = null;
    };
  }, [fx, fy]);

  // A new time of day crossfades in.
  useEffect(() => {
    sceneRef.current = scene;
    api.current?.setScene(scene);
  }, [scene]);

  return <canvas ref={ref} className={"pixel-scene " + kind + " " + (className ?? "")} data-scene={scene} aria-hidden="true" />;
}
