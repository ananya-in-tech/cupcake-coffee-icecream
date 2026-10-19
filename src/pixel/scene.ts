/**
 * The pixel-art dusk landscape behind the landing page and the top of every app page.
 *
 * The scene is drawn once per size into layer canvases (sky, clouds, far mountains, forest hills, grassland,
 * flower valley, foreground), then composited each frame with small parallax offsets and a few sprites on top
 * (stars, birds, petals, fireflies, the lantern glow and a shadow warrior sliding along a rope).
 *
 * Shapes are laid out on a 227 × 150 design grid and stretched to the canvas, so the same scene fits any size.
 * Sprites (shrine, torii, warrior, birds) scale by whole pixels so they stay crisp.
 */

export type SceneVariant = "hero" | "strip";

const DESIGN_W = 227;
const DESIGN_H = 150;
/** The strip shows only the distant view: everything above the forest line. */
const STRIP_CROP = 118;
/** Where the shrine sits: clear of the hero copy on the left, below the second peak. */
const SHRINE_X = 92;
/** Extra pixels on each side of a layer so parallax never shows an edge. */
const PAD = 4;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (a: string, b: string, x: number, y: number, f: number) => (f * 16 > BAYER[y & 3][x & 3] + 0.5 ? b : a);

const rgbCache = new Map<string, [number, number, number]>();
function rgb(hex: string) {
  let v = rgbCache.get(hex);
  if (!v) {
    v = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    rgbCache.set(hex, v);
  }
  return v;
}

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Fill = string | ((x: number, y: number) => string);
type Pt = [number, number];

interface Painter {
  W: number;
  H: number;
  set(x: number, y: number, c: string): void;
  rect(x0: number, x1: number, y0: number, y1: number, c: string): void;
  poly(pts: Pt[], c: Fill): void;
  /** A pine silhouette: a stack of rows that widen towards the base. */
  pine(cx: number, base: number, h: number, c: string): void;
}

function layer(W: number, H: number, paint: (p: Painter) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const set = (x: number, y: number, c: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const [r, g, b] = rgb(c);
    const i = (y * W + x) * 4;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = 255;
  };
  const rect = (x0: number, x1: number, y0: number, y1: number, c: string) => {
    for (let y = Math.round(y0); y <= Math.round(y1); y++) for (let x = Math.round(x0); x <= Math.round(x1); x++) set(x, y, c);
  };
  const poly = (pts: Pt[], c: Fill) => {
    let minY = H, maxY = 0, minX = W, maxX = 0;
    for (const [x, y] of pts) {
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    }
    for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
      for (let x = Math.max(0, Math.floor(minX)); x <= Math.min(W - 1, Math.ceil(maxX)); x++) {
        const px = x + 0.5, py = y + 0.5;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) set(x, y, typeof c === "function" ? c(x, y) : c);
      }
    }
  };
  const pine = (cx: number, base: number, h: number, c: string) => {
    h = Math.round(h);
    for (let i = 0; i < h; i++) {
      const hw = Math.floor(i / 2.5);
      rect(cx - hw, cx + hw, base - h + i, base - h + i, c);
    }
  };
  paint({ W, H, set, rect, poly, pine });
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Draw a sprite given as rows of characters; `.` is transparent. */
function sprite(ctx: CanvasRenderingContext2D, rows: string[], colors: Record<string, string>, x: number, y: number, k: number, flip = false) {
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

const WARRIOR = ["..ooo..", "...x...", "..xx...", "..xx...", "..xxx..", "..xxx..", "...xx..", "..x.x..", ".x...x."];
const BIRD_UP = ["x...x", ".x.x.", "..x.."];
const BIRD_FLAT = [".....", "xx.xx", "..x.."];

export interface Scene {
  W: number;
  H: number;
  draw(ctx: CanvasRenderingContext2D, frame: number, parallax: number): void;
}

export function buildScene(W: number, H: number, variant: SceneVariant): Scene {
  const LW = W + PAD * 2;
  const designH = variant === "strip" ? STRIP_CROP : DESIGN_H;
  const sy = H / designH;
  // On narrow screens, don't squeeze the scene sideways: keep its proportions and crop the sides instead,
  // keeping the big mountain in view.
  const sx = Math.max(LW / DESIGN_W, sy);
  const visible = LW / sx;
  const x0 = Math.min(Math.max(0, 160 - visible * 0.55), DESIGN_W - visible);
  const X = (x: number) => Math.round((x - x0) * sx);
  const Y = (y: number) => Math.round(y * sy);
  const P = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [X(x), Y(y)]);
  /** Whole-pixel scale for sprites so they stay crisp. */
  const k = Math.max(1, Math.round(sy * 0.9));
  const full = variant === "hero";

  const sky = layer(LW, H, ({ set }) => {
    const s = ["#26266c", "#33328a", "#4b45a0", "#6a58b5", "#8f6cc0", "#bb80c4", "#e396b8", "#ffbca6"];
    const horizon = Y(100);
    for (let y = 0; y < H; y++) {
      const t = Math.min(y / horizon, 1) * (s.length - 1);
      const i = Math.floor(t);
      for (let x = 0; x < LW; x++) set(x, y, dither(s[i], s[Math.min(i + 1, s.length - 1)], x, y, t - i));
    }
  });

  const clouds = layer(LW, H, ({ set }) => {
    const streaks: [number, number, number, string][] = [
      [16, 10, 80, "#423d98"], [17, 0, 64, "#423d98"], [24, 120, 230, "#5d52ad"], [25, 135, 210, "#5d52ad"],
      [34, 20, 100, "#7d66bb"], [35, 40, 90, "#7d66bb"], [44, 150, 235, "#a77cc4"], [56, 0, 60, "#cf8fbf"], [57, 10, 44, "#cf8fbf"],
    ];
    for (const [yy, x0d, x1d, c] of streaks) {
      const y0 = Y(yy);
      const rows = Math.max(1, Math.round(sy));
      const x0 = X(x0d), x1 = X(x1d);
      for (let r = 0; r < rows; r++)
        for (let x = x0; x <= x1; x++) {
          const edge = Math.min(x - x0, x1 - x);
          if (edge > 3 || (x + y0 + r) % 2 === 0) set(x, y0 + r, c);
        }
    }
  });

  const far = layer(LW, H, ({ poly, set }) => {
    poly(P([[0, 74], [25, 56], [45, 66], [70, 44], [95, 62], [120, 52], [140, 64], [235, 58], [235, 112], [0, 112]]), "#b48ccc");
    poly(P([[25, 56], [45, 66], [40, 112], [30, 112]]), "#a07fc4");
    poly(P([[70, 44], [95, 62], [90, 112], [78, 112]]), "#9b7ac2");
    poly(P([[125, 34], [98, 112], [120, 112], [123, 66]]), "#4a3d98");
    poly(P([[125, 34], [123, 66], [120, 112], [150, 112], [136, 60]]), "#ee8f6a");
    poly(P([[125, 34], [136, 60], [150, 112], [156, 112], [143, 64]]), "#c9677e");
    poly(P([[170, 6], [110, 112], [146, 112], [158, 56]]), "#5a49ad");
    poly(P([[170, 6], [158, 56], [146, 112], [178, 112], [175, 48]]), "#f79a5c");
    poly(P([[170, 6], [175, 48], [166, 30]]), "#ffc27a");
    poly(P([[170, 6], [175, 48], [178, 112], [200, 112], [190, 56]]), "#e46f7c");
    poly(P([[170, 6], [190, 56], [200, 112], [235, 112], [235, 74], [205, 40]]), "#7b5cc4");
    poly(P([[205, 40], [235, 74], [235, 50]]), "#5a49ad");
    poly(P([[170, 6], [164, 18], [168, 17], [171, 22], [175, 16], [178, 20], [175, 13]]), "#ffe6d6");
    // Haze at the foot of the range, so the mountains read as far away.
    const h0 = Y(88), h1 = Y(112);
    for (let y = h0; y < h1; y++) for (let x = 0; x < LW; x++) if (((y - h0) / (h1 - h0)) * 16 > BAYER[y & 3][x & 3] + 0.5) set(x, y, "#e7a7c0");
  });

  const mid = layer(LW, H, ({ poly, pine, rect, set }) => {
    const rnd = seeded(11);
    poly(P([[0, 106], [30, 98], [60, 102], [90, 96], [130, 104], [170, 98], [200, 102], [235, 98], [235, 150], [0, 150]]), "#4b3f8f");
    for (let x = 0; x < LW; x += Math.max(3, Math.round(4 * sy))) pine(x, Y(112), (5 + rnd() * 6) * sy, "#3a2f78");
    for (let x = 2; x < LW; x += Math.max(3, Math.round(5 * sy))) pine(x, Y(117), (4 + rnd() * 5) * sy, "#2d2560");
    if (!full) return;
    // The shrine on its hill.
    poly(P([[56, 118], [76, 102], [98, 100], [118, 106], [132, 118]]), "#2d2560");
    poly(P([[56, 118], [76, 102], [98, 100], [118, 106], [114, 107], [96, 103], [76, 105], [60, 118]]), "#3f8a7e");
    const cx = X(SHRINE_X), by = Y(100);
    const r = (dx0: number, dx1: number, dy0: number, dy1: number, c: string) => rect(cx + dx0 * k, cx + dx1 * k + k - 1, by + dy0 * k, by + dy1 * k + k - 1, c);
    r(-11, 11, 0, 0, "#4a3a6e");
    r(-8, 8, -6, -1, "#3b2f5e");
    r(-4, 4, -5, -1, "#ffb45e");
    r(-1, 1, -4, -1, "#ffe08a");
    ([[13, 7], [11, 8], [8, 9], [5, 10], [3, 11], [1, 12]] as const).forEach(([hw, dy]) => r(-hw, hw, -dy, -dy, "#1f2d55"));
    r(-14, -14, -8, -8, "#1f2d55");
    r(14, 14, -8, -8, "#1f2d55");
    r(0, 0, -18, -13, "#1f2d55");
    set(cx, by - 18 * k - 1, "#1f2d55");
  });

  const grass = full
    ? layer(LW, H, ({ poly, set }) => {
        const rnd = seeded(23);
        poly(P([[0, 118], [40, 115], [90, 119], [140, 116], [190, 119], [235, 116], [235, 150], [0, 150]]), (x, y) => dither("#3f7a74", "#4f8f86", x, y, ((x * 7 + y * 3) % 11) / 11));
        const n = Math.round((LW * (Y(128) - Y(118))) / 9);
        for (let i = 0; i < n; i++) set(Math.floor(rnd() * LW), Y(118) + Math.floor(rnd() * (Y(128) - Y(118))), rnd() < 0.5 ? "#5fa38f" : "#2f5f5c");
      })
    : null;

  const flowers = full
    ? layer(LW, H, ({ poly, set, rect }) => {
        const rnd = seeded(37);
        poly(P([[0, 127], [50, 124], [100, 128], [150, 125], [200, 128], [235, 125], [235, 150], [0, 150]]), "#356660");
        const colors = ["#ffc2dc", "#ffe08a", "#fff1ea", "#e46f7c", "#f79a5c", "#c9b3e6"];
        const top = Y(127), band = Y(144) - top;
        const n = Math.round((LW * band) / 7);
        for (let i = 0; i < n; i++) {
          const x = Math.floor(rnd() * LW), y = top + Math.floor(rnd() * band);
          set(x, y, colors[Math.floor(rnd() * colors.length)]);
          set(x, y + 1, "#2a524e");
        }
        // A stream winding down through the meadow.
        const s0 = Y(116);
        for (let y = s0; y < H; y++) {
          const c = X(118) + 6 * sy * Math.sin(y / (6 * sy)) + (y - s0) * 0.25;
          const hw = Math.floor(1 + (y - s0) / (11 * sy));
          for (let x = Math.round(c - hw); x <= Math.round(c + hw); x++) set(x, y, (x + y) % 5 === 0 ? "#b6a2e6" : "#8a78d0");
        }
        // The bridge across it.
        const b0 = X(106), b1 = X(140), by = Y(134), bh = 6 * sy;
        for (let x = b0; x <= b1; x++) {
          const y = by - Math.round(bh * Math.sin((Math.PI * (x - b0)) / (b1 - b0)));
          rect(x, x, y, y + k - 1, "#a04a5e");
          rect(x, x, y + k, y + 2 * k - 1, "#7a3f55");
          set(x, y - 3 * k, "#c46a7a");
          if ((x - b0) % (5 * k) === 0) rect(x, x, y - 3 * k + 1, y - 1, "#7a3f55");
        }
        // A torii gate in the flower field.
        const tx = X(40), tb = Y(138);
        const tr = (dx0: number, dx1: number, dy0: number, dy1: number, c: string) => rect(tx + dx0 * k, tx + dx1 * k + k - 1, tb + dy0 * k, tb + dy1 * k + k - 1, c);
        tr(-5, -4, -9, 0, "#c9473d");
        tr(4, 5, -9, 0, "#c9473d");
        tr(-7, 7, -11, -11, "#7a2a2a");
        tr(-6, 6, -10, -10, "#c9473d");
        tr(-5, 5, -7, -7, "#c9473d");
      })
    : null;

  // The rope the warrior slides along, in layer coordinates.
  const leftX = X(12), rightX = X(224);
  const ropeA: Pt = [leftX + Math.round(8 * sy), Y(56)];
  const ropeB: Pt = [rightX - Math.round(8 * sy), Y(66)];
  const ropeY = (x: number) => {
    const t = (x - ropeA[0]) / (ropeB[0] - ropeA[0]);
    return ropeA[1] + t * (ropeB[1] - ropeA[1]) + 14 * sy * Math.sin(Math.PI * t);
  };

  const fg = full
    ? layer(LW, H, ({ poly, rect, pine, set }) => {
        const rnd = seeded(53);
        poly(P([[0, 143], [60, 141], [120, 144], [180, 141], [235, 143], [235, 150], [0, 150]]), "#1b1640");
        for (let x = 0; x < LW; x += 2) if (rnd() < 0.6) set(x, Y(141) + Math.floor(rnd() * 2 * sy), "#1b1640");
        const trunk = Math.max(2, Math.round(2.5 * sy));
        rect(leftX - trunk, leftX + trunk, Y(40), H, "#1b1640");
        rect(rightX - trunk, rightX + trunk, Y(46), H, "#1b1640");
        ([[24, 18], [38, 22], [54, 26], [70, 24]] as const).forEach(([b, h]) => pine(leftX, Y(b), h * sy, "#1b1640"));
        ([[30, 16], [46, 20], [62, 24], [78, 22]] as const).forEach(([b, h]) => pine(rightX, Y(b), h * sy, "#1b1640"));
        rect(leftX, ropeA[0], ropeA[1], ropeA[1] + k, "#1b1640");
        rect(ropeB[0], rightX, ropeB[1], ropeB[1] + k, "#1b1640");
        for (let x = ropeA[0]; x <= ropeB[0]; x++) set(x, ropeY(x), "#120e2e");
        // Stone lantern.
        const lx = X(197), lb = Y(142);
        const lr = (dx0: number, dx1: number, dy0: number, dy1: number) => rect(lx + dx0 * k, lx + dx1 * k + k - 1, lb + dy0 * k, lb + dy1 * k + k - 1, "#241d4a");
        lr(-1, 1, -6, 0);
        lr(-4, 4, -12, -12);
        lr(-3, 3, -11, -7);
        lr(-2, 2, -13, -13);
      })
    : null;

  // Moving things, in canvas coordinates.
  const area = W * H;
  const petals = Array.from({ length: Math.max(8, Math.round(area / 1800)) }, (_, i) => ({
    x: (i * 41) % W,
    y: (i * 29) % Math.max(1, H - 4),
    vx: -(0.22 + (i % 3) * 0.07) * Math.max(1, sy * 0.7),
    vy: (0.1 + (i % 4) * 0.04) * Math.max(1, sy * 0.7),
  }));
  const fireflies = Array.from({ length: full ? Math.max(6, Math.round(W / 18)) : 0 }, (_, i) => ({
    x: Math.round(W * 0.12 + ((i * 97) % Math.round(W * 0.76))),
    y: Y(118) + ((i * 7) % Math.max(1, Y(140) - Y(118))),
    p: i * 5,
  }));
  const stars = Array.from({ length: Math.max(8, Math.round(W / 14)) }, (_, i) => ({
    x: (i * 53 + 11) % W,
    y: 2 + ((i * 13) % Math.max(4, Y(26))),
    p: i * 3,
  }));
  const birdY = Y(full ? 40 : 30);

  return {
    W,
    H,
    draw(ctx, f, parallax) {
      const p = (depth: number) => -PAD + Math.round(parallax * depth);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sky, -PAD, 0);
      ctx.fillStyle = "#fff1ea";
      for (const s of stars) if (((f + s.p) >> 3) % 4) ctx.fillRect(s.x, s.y, 1, 1);

      const drift = -Math.round((f * 0.06 * Math.max(1, sy)) % LW);
      ctx.drawImage(clouds, drift - PAD, 0);
      ctx.drawImage(clouds, drift - PAD + LW, 0);

      // A small flock crossing the sky, right to left.
      const span = W + 60 * k;
      const bx = W + 20 * k - ((f * 0.35 * k) % span);
      const wing = (f >> 2) % 2 ? BIRD_UP : BIRD_FLAT;
      [[0, 0], [7, 3], [14, 1]].forEach(([dx, dy], i) => sprite(ctx, (f >> 2) % 2 === i % 2 ? wing : BIRD_UP, { x: "#1f1840" }, bx + dx * k, birdY + dy * k, k));

      ctx.drawImage(far, p(0.5), 0);
      ctx.drawImage(mid, p(1), 0);
      if (full) {
        // Shrine lanterns flicker.
        ctx.fillStyle = f % 8 < 5 ? "#ffe08a" : "#ffb45e";
        ctx.fillRect(X(SHRINE_X) + p(1) - k, Y(100) - 4 * k, 3 * k, 4 * k);
        ctx.drawImage(grass!, p(2), 0);
        ctx.drawImage(flowers!, p(3), 0);
        for (const q of fireflies) {
          if (((f + q.p) >> 2) % 3 === 0) continue;
          ctx.fillStyle = "#ffe08a";
          ctx.fillRect(Math.round(q.x + Math.sin((f + q.p) / 12) * 3 * sy) + p(3) + PAD, Math.round(q.y + Math.cos((f + q.p) / 15) * 2 * sy), 1, 1);
        }
        ctx.drawImage(fg!, p(4), 0);
        ctx.fillStyle = f % 7 < 5 ? "#ffc46e" : "#ffdb94";
        ctx.fillRect(X(197) - 3 * k + p(4), Y(142) - 11 * k, 7 * k, 4 * k);

        // The warrior slides across, rests, and slides back.
        const cyc = f % 240;
        const go = cyc < 100, back = cyc >= 120 && cyc < 220;
        const t = go ? cyc / 100 : cyc < 120 ? 1 : back ? 1 - (cyc - 120) / 100 : 0;
        const e = t * t * (3 - 2 * t);
        const hx = ropeA[0] + e * (ropeB[0] - ropeA[0]);
        const hy = ropeY(hx) + 1;
        const ox = p(4);
        sprite(ctx, WARRIOR, { o: "#7a3f55", x: "#0e0a24" }, hx + ox - 3 * k, hy, k, back);
        if (go || back) {
          const dir = back ? -1 : 1;
          const fl = (f >> 2) % 2;
          ctx.fillStyle = "#e46f7c";
          for (const [dx, dy] of [[2, 4], [3, 4 + fl], [4, 5 - fl]]) ctx.fillRect(Math.round(hx + ox - dir * dx * k), Math.round(hy + dy * k), k, k);
        }
      }
      // Petals drift down and to the left, wrapping around the edges.
      ctx.fillStyle = "#ffc2dc";
      const ps = Math.max(1, k - 1);
      for (const q of petals) {
        const x = (((q.x + q.vx * f) % W) + W) % W;
        const y = (q.y + q.vy * f) % H;
        ctx.fillRect(Math.round(x), Math.round(y), ps, ps);
      }
    },
  };
}
