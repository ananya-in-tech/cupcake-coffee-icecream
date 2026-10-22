/**
 * A small pixel-art toolkit: layers you paint pixel by pixel, value noise for texture, ordered dithering
 * between palette colours, outlines, and helpers for clouds, foliage and rock.
 *
 * Scenes paint in "scene coordinates": x runs across the scene's design width (which can be wider than the
 * canvas on narrow screens, where the sides are cropped), y runs down the canvas.
 */

/** Extra pixels on each side of a layer so parallax never shows an edge. */
export const PAD = 6;

/* ---------- colour ---------- */

const packed = new Map<string, number>();
/** "#rrggbb" → a little-endian RGBA word for a Uint32Array view of ImageData. */
export function px(c: string) {
  let v = packed.get(c);
  if (v === undefined) {
    const n = parseInt(c.slice(1, 7), 16);
    v = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
    packed.set(c, v);
  }
  return v;
}

const B8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];
/** Ordered-dither threshold in [0, 1) for a pixel. */
export const bayer = (x: number, y: number) => (B8[y & 7][x & 7] + 0.5) / 64;

/** Pick from a dark→light palette at t ∈ [0, 1], dithering between neighbouring colours. */
export function ramp(cols: readonly string[], t: number, x: number, y: number) {
  const n = cols.length;
  const v = Math.min(Math.max(t, 0), 0.9999) * (n - 1);
  const i = Math.floor(v);
  return v - i > bayer(x, y) ? cols[Math.min(i + 1, n - 1)] : cols[i];
}

/* ---------- noise ---------- */

export function hash(x: number, y: number, s = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, s = 0, oct = 3) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise(x * f, y * f, s + i * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}
/**
 * Cellular noise for rock: the plane is split into irregular cells, each shaded like a rounded boulder.
 * Returns how lit this pixel is on its cell (towards the light at `lx, ly`) and whether it sits in a crevice.
 */
export function boulder(x: number, y: number, size: number, seed: number, lx: number, ly: number, stretch = 1) {
  const gx = x / size, gy = y / (size * stretch);
  const ix = Math.floor(gx), iy = Math.floor(gy);
  let d1 = 9, d2 = 9, ox = 0, oy = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const dx = gx - (ix + i + hash(ix + i, iy + j, seed)), dy = gy - (iy + j + hash(ix + i, iy + j, seed + 1));
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; ox = dx; oy = dy; } else if (d < d2) d2 = d;
    }
  return { lit: ox * lx + oy * ly, crevice: d2 - d1 < 0.09 };
}

export function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* ---------- layers ---------- */

export class Layer {
  readonly LW: number;
  /** Scene-x range this layer covers, including the parallax padding. */
  readonly x0: number;
  readonly x1: number;
  readonly canvas: HTMLCanvasElement;
  readonly u32: Uint32Array;
  private readonly img: ImageData;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(readonly W: number, readonly H: number, private readonly ox: number) {
    this.LW = W + PAD * 2;
    this.x0 = ox - PAD;
    this.x1 = ox + W + PAD;
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.LW;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext("2d")!;
    this.img = this.ctx.createImageData(this.LW, H);
    this.u32 = new Uint32Array(this.img.data.buffer);
  }

  private idx(x: number, y: number) {
    const lx = Math.round(x) - this.ox + PAD, ly = Math.round(y);
    return lx < 0 || ly < 0 || lx >= this.LW || ly >= this.H ? -1 : ly * this.LW + lx;
  }
  set(x: number, y: number, c: string) {
    const i = this.idx(x, y);
    if (i >= 0) this.u32[i] = px(c);
  }
  has(x: number, y: number) {
    const i = this.idx(x, y);
    return i >= 0 && this.u32[i] !== 0;
  }
  rect(xa: number, xb: number, ya: number, yb: number, c: string) {
    for (let y = Math.round(ya); y <= Math.round(yb); y++) for (let x = Math.round(xa); x <= Math.round(xb); x++) this.set(x, y, c);
  }
  /** Visit every pixel in a box; `fn` returns a colour to paint or null to skip. */
  paint(xa: number, xb: number, ya: number, yb: number, fn: (x: number, y: number) => string | null | undefined) {
    const x0 = Math.max(Math.floor(xa), this.x0), x1 = Math.min(Math.ceil(xb), this.x1 - 1);
    const y0 = Math.max(Math.floor(ya), 0), y1 = Math.min(Math.ceil(yb), this.H - 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const c = fn(x, y);
        if (c) this.set(x, y, c);
      }
  }
  /** Fill a polygon given in scene coordinates. */
  poly(pts: [number, number][], c: string | ((x: number, y: number) => string | null)) {
    let a = Infinity, b = -Infinity, d = Infinity, e = -Infinity;
    for (const [x, y] of pts) { a = Math.min(a, x); b = Math.max(b, x); d = Math.min(d, y); e = Math.max(e, y); }
    this.paint(a, b, d, e, (x, y) => (inPoly(pts, x + 0.5, y + 0.5) ? (typeof c === "string" ? c : c(x, y)) : null));
  }
  /** Paint a 1px line. */
  line(xa: number, ya: number, xb: number, yb: number, c: string) {
    const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya), 1);
    for (let i = 0; i <= n; i++) this.set(xa + ((xb - xa) * i) / n, ya + ((yb - ya) * i) / n, c);
  }
  /** Colour the outer edge of everything painted so far: `top` for edges facing up, `side` for the rest. */
  outline(side: string, top = side) {
    const { u32, LW, H } = this;
    const src = u32.slice();
    const s = px(side), t = px(top);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < LW; x++) {
        const i = y * LW + x;
        if (!src[i]) continue;
        const up = y > 0 && !src[i - LW];
        if (up) u32[i] = t;
        else if ((x > 0 && !src[i - 1]) || (x < LW - 1 && !src[i + 1]) || (y < H - 1 && !src[i + LW])) u32[i] = s;
      }
  }
  /** Copy every painted pixel of this layer onto another of the same size. */
  blitTo(dest: Layer) {
    const a = this.u32, b = dest.u32;
    for (let i = 0; i < a.length; i++) if (a[i]) b[i] = a[i];
  }
  clear() {
    this.u32.fill(0);
  }
  done() {
    this.ctx.putImageData(this.img, 0, 0);
    return this.canvas;
  }
}

export function inPoly(pts: [number, number][], px_: number, py: number) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > py !== yj > py && px_ < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* ---------- painted elements ---------- */

export interface CloudPalette { line: string; shade: string; lo: string; mid: string; hi: string }

/**
 * A cumulus cloud: a cluster of round puffs with a flat base, lit from above, outlined like the references.
 * Paints into `tmp` (cleared first), outlines it, then copies it onto `dest`.
 */
export function cloud(dest: Layer, tmp: Layer, puffs: [number, number, number][], base: number, pal: CloudPalette, seed = 1) {
  tmp.clear();
  let a = Infinity, b = -Infinity, top = Infinity;
  for (const [cx, cy, r] of puffs) { a = Math.min(a, cx - r); b = Math.max(b, cx + r); top = Math.min(top, cy - r); }
  const cols = [pal.shade, pal.lo, pal.mid, pal.hi];
  tmp.paint(a, b, top, base, (x, y) => {
    let lit = -Infinity;
    for (const [cx, cy, r] of puffs) {
      const dx = x - cx, dy = y - cy;
      const d = (dx * dx + dy * dy) / (r * r);
      if (d > 1) continue;
      // Brightest towards the upper left of each puff, darker underneath.
      lit = Math.max(lit, 0.95 - (dy / r) * 0.55 - (dx / r) * 0.12 - d * 0.25);
    }
    if (lit === -Infinity) return null;
    const t = lit - Math.max(0, (y - (base - (base - top) * 0.25)) / ((base - top) * 0.25)) * 0.35 + (fbm(x * 0.18, y * 0.18, seed) - 0.5) * 0.25;
    return ramp(cols, t, x, y);
  });
  tmp.outline(pal.line, pal.hi);
  tmp.blitTo(dest);
}

/** A ragged leafy blob, lit from the upper left. `pal` runs dark → light. */
export function foliage(L: Layer, cx: number, cy: number, rx: number, ry: number, pal: readonly string[], seed = 3) {
  L.paint(cx - rx - 1, cx + rx + 1, cy - ry - 1, cy + ry + 1, (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    const d = dx * dx + dy * dy;
    const edge = 1 - 0.45 * noise(x * 0.45, y * 0.45, seed);
    if (d > edge) return null;
    const t = 0.62 - dy * 0.38 - dx * 0.16 + (fbm(x * 0.32, y * 0.32, seed + 5) - 0.5) * 0.9;
    return ramp(pal, t, x, y);
  });
}

/** Scatter `n` small foliage clumps along a strip — handy for ledges and hill tops. */
export function shrubs(L: Layer, xa: number, xb: number, yAt: (x: number) => number, n: number, size: number, pal: readonly string[], seed = 9) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = xa + r() * (xb - xa);
    const s = size * (0.6 + r() * 0.7);
    foliage(L, x, yAt(x) - s * 0.4, s, s * 0.7, pal, seed + i);
  }
}

/* ---------- animation helpers (canvas coordinates) ---------- */

/** Draw a sprite given as rows of characters; `.` is transparent. */
export function sprite(ctx: CanvasRenderingContext2D, rows: readonly string[], colors: Record<string, string>, x: number, y: number, k = 1, flip = false) {
  const w = rows[0].length;
  rows.forEach((row, j) => {
    for (let i = 0; i < w; i++) {
      const ch = row[flip ? w - 1 - i : i];
      if (ch === ".") continue;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(Math.round(x) + i * k, Math.round(y) + j * k, k, k);
    }
  });
}

const BIRD_UP = ["x...x", ".x.x.", "..x.."];
const BIRD_FLAT = [".....", "xx.xx", "..x.."];
/** A small flock crossing the sky, wings flapping out of step. */
export function flock(ctx: CanvasRenderingContext2D, f: number, W: number, y: number, k: number, color: string, speed = 0.35, offset = 0, count = 3) {
  const span = W + 80 * k;
  const bx = W + 30 * k - ((f * speed * k + offset) % span);
  for (let i = 0; i < count; i++) {
    const dx = i * 8, dy = (i % 2) * 4 + Math.round(Math.sin((f + i * 7) / 10) * k);
    sprite(ctx, ((f >> 2) + i) % 2 ? BIRD_UP : BIRD_FLAT, { x: color }, bx + dx * k, y + dy * k, k);
  }
}
