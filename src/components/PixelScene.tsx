import { useEffect, useRef } from "react";
import { buildScene, type Scene, type SceneVariant } from "../pixel/scene";

/** How many CSS pixels one scene pixel covers. */
const PIXEL = 3;
/** Milliseconds per animation frame: a low frame rate reads as pixel art rather than smooth motion. */
const FRAME_MS = 70;

/**
 * The dusk landscape, drawn on a low-resolution canvas and scaled up without smoothing.
 * It fills its parent, redraws on resize, pauses while off screen, and holds still for reduced motion.
 */
export default function PixelScene({ variant, className }: { variant: SceneVariant; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let scene: Scene | null = null;
    let frame = 40;
    let parallax = 0;
    let target = 0;
    let visible = true;
    let raf = 0;
    let last = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(40, Math.ceil(rect.width / PIXEL));
      const H = Math.max(20, Math.ceil(rect.height / PIXEL));
      if (scene && scene.W === W && scene.H === H) return;
      canvas.width = W;
      canvas.height = H;
      scene = buildScene(W, H, variant);
      scene.draw(ctx, frame, parallax);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || !scene || reduce.matches || document.hidden) return;
      if (now - last < FRAME_MS) return;
      last = now;
      frame++;
      parallax += (target - parallax) * 0.2;
      scene.draw(ctx, frame, parallax);
    };

    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    const onMove = (e: PointerEvent) => {
      if (variant === "hero") target = (e.clientX / window.innerWidth) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove);
    resize();
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [variant]);

  return <canvas ref={ref} className={"pixel-scene " + (className ?? "")} aria-hidden="true" />;
}
