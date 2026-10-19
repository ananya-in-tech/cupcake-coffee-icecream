import { Layer, PAD, hash, ramp } from "../engine";

export type SceneKind = "hero" | "band" | "strip";

export interface Scene {
  W: number;
  H: number;
  /** Draw one frame. `parallax` runs from -1 to 1 with the pointer. */
  draw(ctx: CanvasRenderingContext2D, f: number, parallax: number): void;
}

/** Layout helpers shared by every scene. */
export interface Frame {
  W: number;
  H: number;
  /** The width the scene is laid out on; wider than W on narrow screens, which crop the sides. */
  DW: number;
  /** Scene x of the canvas's left edge. */
  ox: number;
  /** Scale for sprites (birds, koi, the warrior), in whole pixels. */
  k: number;
  /** Fraction of the design width → scene x. */
  X(fx: number): number;
  /** Fraction of the height → scene y. */
  Y(fy: number): number;
  /** Design units (a 150-pixel-tall scene) → scene pixels. */
  S(v: number): number;
  layer(): Layer;
  /** Scratch layer for painting one object before outlining it. */
  tmp: Layer;
  /** Canvas x for a scene x. */
  cx(x: number): number;
}

export function frame(W: number, H: number, minAspect: number, focus: number): Frame {
  const DW = Math.max(W, Math.round(H * minAspect));
  const ox = Math.round((DW - W) * focus);
  const u = H / 150;
  return {
    W, H, DW, ox,
    k: H >= 210 ? 2 : 1,
    X: (fx) => fx * DW,
    Y: (fy) => fy * H,
    S: (v) => v * u,
    layer: () => new Layer(W, H, ox),
    tmp: new Layer(W, H, ox),
    cx: (x) => x - ox,
  };
}

/** Draw a finished layer with a parallax shift for its depth (0 = still, up to 5 = nearest). */
export function put(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, parallax: number, depth: number, dx = 0) {
  ctx.drawImage(canvas, -PAD + Math.round(parallax * depth + dx), 0);
}

/** Thin, tapered streaks of cloud across the sky. */
export function streaks(L: Layer, rows: [number, number, number, string][], thick: number) {
  for (const [y0, xa, xb, c] of rows)
    for (let r = 0; r < thick; r++)
      for (let x = Math.round(xa); x <= xb; x++) {
        const edge = Math.min(x - xa, xb - x);
        if (edge > 6 || hash(x, y0 + r, 3) < edge / 7) L.set(x, y0 + r, c);
      }
}

/** A waterfall: a striped texture that scrolls downward each frame. */
export class Fall {
  private readonly tex: HTMLCanvasElement;
  private readonly h: number;
  static readonly P = 12;
  constructor(readonly x: number, readonly y0: number, readonly y1: number, readonly w: number, seed = 1) {
    this.h = Math.max(1, Math.round(y1 - y0));
    const P = Fall.P;
    this.tex = document.createElement("canvas");
    this.tex.width = Math.max(1, Math.round(w));
    this.tex.height = this.h + P;
    const ctx = this.tex.getContext("2d")!;
    for (let i = 0; i < this.tex.width; i++) {
      const off = Math.floor(hash(i, 0, seed) * P);
      const edge = i === 0 || i === this.tex.width - 1;
      for (let y = 0; y < this.tex.height; y++) {
        const b = (y + off) % P;
        ctx.fillStyle = b < 2 ? "#ffffff" : b < 4 ? "#e4f6ff" : edge ? "#5aa0e0" : b < 8 ? "#a8dcfa" : "#7cc4f4";
        ctx.fillRect(i, y, 1, 1);
      }
    }
  }
  draw(ctx: CanvasRenderingContext2D, f: number, ox: number, dx: number, speed: number) {
    const off = Fall.P - 1 - (Math.floor(f * speed) % Fall.P);
    ctx.drawImage(this.tex, 0, off, this.tex.width, this.h, Math.round(this.x - ox + dx), Math.round(this.y0), this.tex.width, this.h);
  }
  /** Spray where the water lands. */
  foam(ctx: CanvasRenderingContext2D, f: number, ox: number, dx: number, size: number) {
    for (let i = 0; i < 14; i++) {
      const t = f >> 1;
      const x = this.x + this.w / 2 + (hash(i, t, 5) - 0.5) * this.w * 3;
      const y = this.y1 - hash(i, t, 9) * size;
      ctx.fillStyle = hash(i, t, 2) > 0.5 ? "#ffffff" : "#d4f0ff";
      ctx.fillRect(Math.round(x - ox + dx), Math.round(y), 1, 1);
    }
  }
}

/** Paint a roof one row at a time: lit on the left, shaded on the right, a dark underside. */
export function roof(L: Layer, cx: number, yTop: number, yBot: number, wTop: number, wBot: number, lit: string, mid: string, under: string) {
  const rows = Math.max(1, Math.round(yBot - yTop));
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const half = wTop + (wBot - wTop) * Math.pow(t, 0.75);
    const y = Math.round(yTop + r);
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) L.set(x, y, r === rows ? under : x < cx ? lit : mid);
  }
  // Upturned eave tips.
  L.set(Math.round(cx - wBot - 1), Math.round(yBot - 1), lit);
  L.set(Math.round(cx + wBot + 1), Math.round(yBot - 1), mid);
}

/**
 * A two-roofed temple with yellow towers, after the sky temple in the references.
 * `u` is the size of one grid unit in scene pixels; the temple is about 26 units wide and 25 tall.
 */
export function pagoda(L: Layer, cx: number, base: number, u: number) {
  const G = (gx0: number, gx1: number, gy0: number, gy1: number, c: string) =>
    L.rect(cx + gx0 * u, Math.max(cx + gx0 * u, cx + (gx1 + 1) * u - 1), base + gy0 * u, Math.max(base + gy0 * u, base + (gy1 + 1) * u - 1), c);
  G(-12, 12, -2, 0, "#e8e2fb");
  G(-12, 12, -2, -2, "#ffffff");
  G(-12, 12, 0, 0, "#b8b0e0");
  for (const sx of [-11, 9]) {
    G(sx, sx + 2, -16, -3, "#ffd23a");
    G(sx + 2, sx + 2, -16, -3, "#d9a020");
    G(sx + 1, sx + 1, -11, -10, "#8a5a20");
    G(sx, sx + 2, -18, -17, "#e0503a");
    G(sx + 1, sx + 1, -19, -19, "#e0503a");
    G(sx + 1, sx + 1, -23, -20, "#d9a020");
  }
  G(-7, 7, -7, -3, "#fff8f0");
  for (const px of [-7, -3, 2, 6]) G(px, px, -7, -3, "#d0443a");
  for (const wx of [-5, 0, 4]) G(wx, wx, -6, -4, "#6a5a9a");
  roof(L, cx, base - 11 * u, base - 8 * u, 5 * u, 11 * u, "#ffb04a", "#f08a3a", "#b85a2a");
  G(-4, 4, -14, -12, "#fff8f0");
  G(-4, -4, -14, -12, "#d0443a");
  G(4, 4, -14, -12, "#d0443a");
  roof(L, cx, base - 18 * u, base - 15 * u, 2 * u, 7 * u, "#ffb04a", "#f08a3a", "#b85a2a");
  G(0, 0, -24, -19, "#ffd23a");
}

export interface HouseOut { windows: [number, number, number, number][]; chimney?: [number, number] }

/** A small gabled house; with `snow` the roof is piled white. Returns its windows and chimney for animation. */
export function house(L: Layer, x0: number, base: number, w: number, h: number, wall: readonly string[], snow: boolean, seed: number): HouseOut {
  const out: HouseOut = { windows: [] };
  const x1 = x0 + w;
  const top = base - h;
  // Walls, lit on the left.
  L.paint(x0, x1, top, base, (x, y) => ramp(wall, 0.75 - ((x - x0) / w) * 0.6 + (hash(x, y, seed) - 0.5) * 0.15, x, y));
  // Windows.
  const ws = Math.max(1, Math.round(w * 0.2));
  const wy = Math.round(top + h * 0.35);
  const spots = w >= 9 ? [x0 + Math.round(w * 0.2), x1 - Math.round(w * 0.2) - ws + 1] : [x0 + Math.round((w - ws) / 2)];
  for (const wx of spots) {
    L.rect(wx, wx + ws - 1, wy, wy + ws - 1, "#ffcf7a");
    L.set(wx, wy, "#fff0b8");
    out.windows.push([wx, wy, ws, ws]);
  }
  // Roof: a gable with eaves.
  const rh = Math.max(3, Math.round(w * 0.45));
  const cx = x0 + w / 2;
  for (let r = 0; r <= rh; r++) {
    const half = (w / 2 + 1.5) * (r / rh);
    const y = top - rh + r;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const edge = r === rh;
      L.set(x, y, snow ? (edge ? "#b8b0e8" : x < cx ? "#ffffff" : "#e2dcfa") : edge ? "#3a2a50" : x < cx ? "#8a6a9a" : "#6a5080");
    }
  }
  if (snow) for (let x = Math.round(x0 - 1); x <= Math.round(x1 + 1); x++) if (hash(x, top, seed) > 0.4) L.set(x, top + 1, "#f4f0ff");
  // Chimney.
  const chx = Math.round(x0 + w * 0.72);
  const chTop = top - Math.round(rh * 0.7);
  L.rect(chx, chx + 1, chTop, top - Math.round(rh * 0.25), "#4a3a6a");
  if (snow) L.rect(chx, chx + 1, chTop - 1, chTop - 1, "#ffffff");
  out.chimney = [chx, chTop - 1];
  return out;
}
