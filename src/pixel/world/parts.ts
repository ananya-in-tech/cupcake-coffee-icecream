import { Layer, hash, noise, ramp } from "../engine";
import type { Palette } from "./palettes";

/** A lantern or lit window that glows: drawn brighter and softer at night. */
export interface Glow { x: number; y: number; w: number; h: number; kind: "lamp" | "window" }

/** A waterfall: a striped texture that scrolls down every frame, with foam where it lands. */
export class Fall {
  private readonly tex: HTMLCanvasElement;
  private readonly h: number;
  static readonly P = 12;
  constructor(readonly x: number, readonly y0: number, readonly y1: number, readonly w: number, cols: readonly [string, string, string, string, string], seed = 1) {
    this.h = Math.max(1, Math.round(y1 - y0));
    const P = Fall.P;
    this.tex = document.createElement("canvas");
    this.tex.width = Math.max(1, Math.round(w));
    this.tex.height = this.h + P;
    const ctx = this.tex.getContext("2d")!;
    const [hi, lo, mid, body, edgeC] = cols;
    for (let i = 0; i < this.tex.width; i++) {
      const off = Math.floor(hash(i, 0, seed) * P);
      const edge = i === 0 || i === this.tex.width - 1;
      for (let y = 0; y < this.tex.height; y++) {
        const b = (y + off) % P;
        ctx.fillStyle = b < 2 ? hi : b < 4 ? lo : edge ? edgeC : b < 8 ? mid : body;
        ctx.fillRect(i, y, 1, 1);
      }
    }
  }
  draw(ctx: CanvasRenderingContext2D, f: number, speed = 2) {
    const off = Fall.P - 1 - (Math.floor(f * speed) % Fall.P);
    ctx.drawImage(this.tex, 0, off, this.tex.width, this.h, Math.round(this.x), Math.round(this.y0), this.tex.width, this.h);
  }
  /** Spray where the water lands. */
  foam(ctx: CanvasRenderingContext2D, f: number, size: number, c1: string, c2: string) {
    for (let i = 0; i < 14; i++) {
      const t = f >> 1;
      const x = this.x + this.w / 2 + (hash(i, t, 5) - 0.5) * this.w * 3;
      const y = this.y1 - hash(i, t, 9) * size;
      ctx.fillStyle = hash(i, t, 2) > 0.5 ? c1 : c2;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
}

/** A lantern: a small wooden frame around a glowing core. Returns its glow spot. */
export function lantern(L: Layer, cx: number, top: number, pal: Palette, size = 1): Glow {
  const w = 3 + size * 2, h = 4 + size * 3;
  const x0 = Math.round(cx - w / 2), y0 = Math.round(top);
  L.rect(x0, x0 + w - 1, y0, y0, pal.wood[0]); // cap
  L.rect(x0, x0 + w - 1, y0 + h - 1, y0 + h - 1, pal.wood[0]); // base
  L.rect(x0, x0 + w - 1, y0 + 1, y0 + h - 2, "#ff9a2a");
  L.rect(x0 + 1, x0 + w - 2, y0 + 1, y0 + h - 2, "#ffd060");
  L.set(x0 + Math.floor(w / 2), y0 + 2, "#fff4c0");
  return { x: x0, y: y0 + 1, w, h: h - 2, kind: "lamp" };
}

/** A pitched roof, one row at a time: lit on the left, shaded on the right, with upturned eave tips. */
export function roof(L: Layer, cx: number, yTop: number, yBot: number, wTop: number, wBot: number, pal: readonly string[]) {
  const rows = Math.max(1, Math.round(yBot - yTop));
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const half = wTop + (wBot - wTop) * Math.pow(t, 0.75);
    const y = Math.round(yTop + r);
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) L.set(x, y, r === rows ? pal[0] : x < cx ? pal[3] : x < cx + half * 0.4 ? pal[2] : pal[1]);
  }
  L.set(Math.round(cx - wBot - 1), Math.round(yBot - 1), pal[3]);
  L.set(Math.round(cx + wBot + 1), Math.round(yBot - 1), pal[2]);
}

/** A small stacked tower: walls with a lit window, a roof on each storey, a spire on top. `cx` and `base` are its foot. */
export function tower(L: Layer, cx: number, base: number, w: number, storeys: number, pal: Palette): Glow[] {
  const glows: Glow[] = [];
  const wall = ["#c8c0e8", "#e8e2f8", "#fff8f0"];
  const wallCol = (x: number, x0: number, w0: number, y: number) => ramp(pal.id === "night" ? pal.rockMid : wall.map((c, i) => (i === 0 ? pal.rock[4] : c)), 0.85 - ((x - x0) / w0) * 0.6, x, y);
  let y = base;
  let half = w / 2;
  for (let i = 0; i < storeys; i++) {
    const wh = Math.max(4, Math.round(half * 0.8));
    const x0 = Math.round(cx - half * 0.8);
    const x1 = Math.round(cx + half * 0.8);
    L.paint(x0, x1, y - wh, y, (x, yy) => wallCol(x, x0, x1 - x0, yy));
    // pillars and a lit window
    L.rect(x0, x0, y - wh, y, pal.wood[1]);
    L.rect(x1, x1, y - wh, y, pal.wood[1]);
    const wx = Math.round(cx - 1), wy = y - Math.round(wh * 0.75);
    L.rect(wx, wx + 2, wy, wy + Math.max(1, Math.round(wh * 0.5)), "#ffcf7a");
    glows.push({ x: wx, y: wy, w: 3, h: Math.max(2, Math.round(wh * 0.5) + 1), kind: "window" });
    const rh = Math.max(3, Math.round(half * 0.45));
    roof(L, cx, y - wh - rh, y - wh, half * 0.2, half, pal.roof);
    y -= wh + rh - 1;
    half *= 0.72;
  }
  L.rect(Math.round(cx), Math.round(cx), y - 5, y, pal.wood[3]);
  L.set(Math.round(cx), y - 6, "#ffd060");
  return glows;
}

/** A small gabled house tucked into a hillside, with lit windows. */
export function hut(L: Layer, x0: number, base: number, w: number, h: number, pal: Palette, seed: number): Glow[] {
  const glows: Glow[] = [];
  const x1 = x0 + w;
  const top = base - h;
  L.paint(x0, x1, top, base, (x, y) => ramp(pal.wood, 0.55 - ((x - x0) / w) * 0.25 + (hash(x, y, seed) - 0.5) * 0.12, x, y));
  // vertical boards
  for (let x = x0 + 3; x < x1; x += 4) L.rect(x, x, top, base, pal.wood[0]);
  const ws = Math.max(3, Math.round(w * 0.22));
  const n = w >= 16 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const wx = n === 1 ? Math.round(x0 + (w - ws) / 2) : Math.round(x0 + w * (0.18 + i * 0.5));
    const wy = Math.round(top + h * 0.28);
    L.rect(wx - 1, wx + ws, wy - 1, wy + ws + 2, pal.wood[0]);
    L.rect(wx, wx + ws - 1, wy, wy + ws + 1, "#ffb84a");
    L.rect(wx + 1, wx + ws - 2, wy + 1, wy + ws, "#ffe49a");
    glows.push({ x: wx, y: wy, w: ws, h: ws + 2, kind: "window" });
  }
  // a railing along the foot
  L.rect(x0 - 2, x1 + 2, base - 4, base - 4, pal.wood[2]);
  for (let x = x0 - 2; x <= x1 + 2; x += 5) L.rect(x, x, base - 4, base, pal.wood[1]);
  roof(L, (x0 + x1) / 2, top - Math.round(w * 0.42), top, w * 0.18, w / 2 + 2, pal.roof);
  return glows;
}

/** Cellular value for a mist bank: soft where it is thin. */
export function mistBank(L: Layer, cx: number, cy: number, rx: number, ry: number, pal: readonly string[], seed: number, wrap: number) {
  for (const off of [-wrap, 0, wrap]) {
    const x = cx + off;
    L.paint(x - rx, x + rx, cy - ry, cy + ry, (px, py) => {
      const dx = (px - x) / rx, dy = (py - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) return null;
      const v = 1 - d * 0.9 + (noise(px * 0.09, py * 0.16, seed) - 0.5) * 0.8;
      if (v < 0.18) return null;
      return ramp(pal, v * 0.95 + 0.05 - (py - cy) / ry * 0.1, px, py);
    });
  }
}
