import { useEffect, useRef } from "react";
import { buildScene, type Scene, type SceneKind, type SceneName } from "../pixel/scenes";

/** How many CSS pixels one scene pixel covers. */
const PIXEL = 3;
/** Milliseconds per animation frame: a low frame rate reads as pixel art rather than smooth motion. */
const FRAME_MS = 70;

/**
 * A pixel-art landscape drawn on a low-resolution canvas and scaled up without smoothing.
 * It fills its parent, redraws on resize, pauses while off screen, and holds still for reduced motion.
 */
export default function PixelScene({ scene: name, kind, className }: { scene: SceneName; kind: SceneKind; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let scene: Scene | null = null;
    let frame = 60;
    let parallax = 0;
    let target = 0;
    let visible = true;
    let raf = 0;
    let last = 0;
    let pending = 0;

    const build = () => {
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(40, Math.ceil(rect.width / PIXEL));
      const H = Math.max(24, Math.ceil(rect.height / PIXEL));
      if (scene && scene.W === W && scene.H === H) return;
      canvas.width = W;
      canvas.height = H;
      scene = buildScene(name, W, H, kind);
      scene.draw(ctx, frame, parallax);
    };
    // Painting a scene takes a moment, so wait for a resize to settle before repainting.
    const onResize = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(build, scene ? 140 : 0);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || !scene || reduce.matches || document.hidden) return;
      if (now - last < FRAME_MS) return;
      last = now;
      frame++;
      parallax += (target - parallax) * 0.15;
      scene.draw(ctx, frame, parallax);
    };

    const ro = new ResizeObserver(onResize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    const onMove = (e: PointerEvent) => (target = (e.clientX / window.innerWidth) * 2 - 1);
    if (kind === "hero") window.addEventListener("pointermove", onMove);
    build();
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(pending);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [name, kind]);

  return <canvas ref={ref} className={"pixel-scene " + (className ?? "")} aria-hidden="true" />;
}
