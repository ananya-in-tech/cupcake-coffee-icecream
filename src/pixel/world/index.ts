import type { SceneId } from "../../background/scenes";
import { drawFrame } from "./animate";
import { DH, DW } from "./geometry";
import { paintWorld, type Painted } from "./paint";
import { paletteFor } from "./palettes";

export { DH, DW } from "./geometry";

/** The valley at one time of day, painted once and shared by everything that shows it. */
export interface World {
  id: SceneId;
  draw(ctx: CanvasRenderingContext2D, frame: number): void;
}

const worlds = new Map<SceneId, World>();
/** Painting takes a moment and a world holds several full-size canvases, so only the most recent few are kept. */
const KEEP = 3;

export function getWorld(id: SceneId): World {
  const hit = worlds.get(id);
  if (hit) {
    // Mark it as the most recently used.
    worlds.delete(id);
    worlds.set(id, hit);
    return hit;
  }
  const painted: Painted = paintWorld(paletteFor(id));
  const world: World = { id, draw: (ctx, f) => drawFrame(ctx, painted, f) };
  worlds.set(id, world);
  while (worlds.size > KEEP) worlds.delete(worlds.keys().next().value as SceneId);
  return world;
}

/** A small still picture of one time of day, for the Settings page. */
export function renderPreview(id: SceneId, width: number, height: number): HTMLCanvasElement {
  const full = document.createElement("canvas");
  full.width = DW;
  full.height = DH;
  const ctx = full.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  // Frame 40 puts the warrior mid-bridge.
  const painted = paintWorld(paletteFor(id));
  drawFrame(ctx, painted, 40);
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const o = out.getContext("2d")!;
  o.imageSmoothingEnabled = false;
  o.drawImage(full, 0, 0, DW, DH, 0, 0, width, height);
  return out;
}
