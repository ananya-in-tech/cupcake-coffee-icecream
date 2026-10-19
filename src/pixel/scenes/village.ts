/**
 * Winter: a snowy valley at dusk. Pink-violet sky with stars, snow peaks, pine forests down the slopes,
 * a frozen river winding through a village of lit windows and chimney smoke, and falling snow.
 */
import { Layer, Particles, bayer, fbm, foliage, hash, noise, pine, ramp, seeded } from "../engine";
import { frame, house, put, streaks, type Scene, type SceneKind } from "./common";

const SKY = ["#4a52c8", "#5a5ad4", "#6f62dc", "#8a68e0", "#a86ce0", "#c870d8", "#e676cc", "#f88ac6", "#ffa2c6", "#ffbccc"];
const LIT = ["#9a96e6", "#c3bdf2", "#e8e2fb", "#ffffff"];
const SHADE = ["#5a5ac8", "#6f6cd4", "#8a84de", "#a59ce8"];
const PINE = ["#141c62", "#1a2878", "#22348e", "#2f46a8", "#4460c0"];
const SNOW_ON = ["#a8b4ec", "#d4dcfa", "#ffffff"];
const SNOW = ["#8f8fe0", "#aaa8ec", "#c6c2f4", "#e2dcfc", "#f6f2ff"];
const WALLS = [
  ["#5a3f80", "#7a5a9a", "#9a6aa8"],
  ["#6a4a7a", "#8a5a8a", "#b87aa8"],
  ["#5a4a8a", "#7a6aa8", "#a08ac0"],
];
const VALLEY = ["#6c6ac8", "#8480d6", "#9e98e2", "#b8b0ee", "#d2caf8"];
const FROST = ["#6a64c0", "#8a7fd0", "#a99ce0", "#c8bcf0"];

function mountain(L: Layer, px: number, py: number, xa: number, xb: number, by: number, seed: number) {
  const ridge = (y: number) => px + ((y - py) / (by - py)) * (xb - px) * 0.18;
  L.paint(xa, xb, py, by, (x, y) => {
    const jag = (noise(x * 0.15, 0, seed) - 0.5) * (by - py) * 0.06;
    const edge = x < px ? py + ((px - x) / (px - xa)) * (by - py) : py + ((x - px) / (xb - px)) * (by - py);
    if (y < edge + jag) return null;
    const depth = (y - py) / (by - py);
    // Snow gullies run diagonally down the faces.
    const gully = noise((x - y * 0.6) * 0.16, y * 0.05, seed);
    if (x < ridge(y)) return gully < 0.3 && depth > 0.15 ? "#7a7ad8" : ramp(LIT, 0.95 - depth * 0.45 + (gully - 0.5) * 0.5, x, y);
    return ramp(SHADE, 0.75 - depth * 0.4 + (gully - 0.5) * 0.6, x, y);
  });
}

export function village(W: number, H: number, kind: SceneKind): Scene {
  const F = frame(W, H, 1.25, 0.5);
  const { X, Y, S, k } = F;
  const horizon = Y(0.52);

  /* Sky with stars and streaks of pink cloud */
  const sky = F.layer();
  sky.paint(sky.x0, sky.x1, 0, H - 1, (x, y) => ramp(SKY, y / horizon, x, y));
  const r = seeded(5);
  for (let i = 0; i < F.DW / 6; i++) sky.set(r() * F.DW, r() * Y(0.35), r() < 0.5 ? "#c8c4ff" : "#8f8ce8");
  streaks(sky, ([[0.12, -0.02, 0.22, "#ef8ad8"], [0.16, 0.05, 0.14, "#f7a6e2"], [0.1, 0.78, 1.02, "#e98ad6"], [0.3, 0.6, 0.78, "#ff9ad0"], [0.33, 0.18, 0.3, "#ff9ad0"]] as const).map(
    ([y, a, b, c]) => [Math.round(Y(y)), X(a), X(b), c] as [number, number, number, string]), Math.max(1, Math.round(S(1.3))));

  /* Mountains: a pink range far down the valley, snow peaks either side */
  const peaks = F.layer();
  peaks.paint(X(0.25), X(0.75), Y(0.38), Y(0.56), (x, y) => {
    const top = Y(0.46) - S(6) * Math.abs(Math.sin(x / S(9))) * noise(x * 0.05, 0, 3);
    return y < top ? null : ramp(["#c888d8", "#d896dc", "#e8a8e4"], 0.7 - (y - top) / S(10), x, y);
  });
  for (const [px, py, xa, xb, s] of [[0.33, 0.3, 0.16, 0.52, 1], [0.68, 0.32, 0.5, 0.82, 2], [0.16, 0.16, -0.18, 0.46, 3], [0.84, 0.2, 0.56, 1.18, 4]]) {
    F.tmp.clear();
    mountain(F.tmp, X(px), Y(py), X(xa), X(xb), Y(0.66), s * 11);
    F.tmp.outline("#3f3fa0", "#ffffff");
    F.tmp.blitTo(peaks);
  }
  // Mist where the valley meets the far range.
  const m0 = Y(0.48), m1 = Y(0.62);
  peaks.paint(peaks.x0, peaks.x1, m0, m1, (x, y) => (peaks.has(x, y) && ((y - m0) / (m1 - m0)) * 0.7 > bayer(x, y) ? "#d8b4ec" : null));

  /* The valley floor and the frozen river */
  const floor = F.layer();
  const rTop = Y(0.53);
  const rc = (y: number) => X(0.5) + S(12) * Math.sin((y - rTop) / S(9)) * ((y - rTop) / (H - rTop));
  const rw = (y: number) => S(0.8) + ((y - rTop) / (H - rTop)) * S(10);
  floor.paint(floor.x0, floor.x1, Y(0.52), H, (x, y) => {
    const d = Math.abs(x - rc(y));
    const half = rw(y) + (noise(y * 0.3, 2, 6) - 0.5) * S(1.5);
    if (d < half) return ramp(["#a898ec", "#c4b8f6", "#e2daff", "#ffffff"], 0.45 + (fbm(x * 0.1, y * 0.5, 8) - 0.5) * 0.9, x, y);
    if (d < half + 1) return "#7a74d0";
    return ramp(VALLEY, 0.35 + (y - Y(0.52)) / (H - Y(0.52)) * 0.5 + (fbm(x * 0.06, y * 0.12, 9) - 0.5) * 0.4, x, y);
  });

  /* Forest covering both slopes, down to the edge of the village */
  const slopes = F.layer();
  const leftTop = (x: number) => Y(0.43) + Math.min(1, x / X(0.46)) * (Y(0.6) - Y(0.43)) + S(3) * noise(x * 0.04, 1, 12);
  const rightTop = (x: number) => Y(0.6) - Math.min(1, (x - X(0.54)) / (F.DW - X(0.54))) * (Y(0.6) - Y(0.41)) + S(3) * noise(x * 0.04, 2, 13);
  const slopeTop = (x: number) => (x < X(0.46) ? leftTop(x) : x > X(0.54) ? rightTop(x) : Infinity);
  const forestEnd = (x: number) => Y(0.74) + S(4) * noise(x * 0.05, 3, 14) - Math.max(0, S(14) - Math.abs(x - rc(Y(0.74))) * 0.25);
  slopes.paint(slopes.x0, slopes.x1, Y(0.38), H, (x, y) => {
    if (y < slopeTop(x) || y > forestEnd(x)) return null;
    if (fbm(x * 0.09, y * 0.18, 15) > 0.64) return ramp(SNOW_ON, 0.5 + (hash(x, y, 1) - 0.5) * 0.4, x, y);
    return ramp(PINE, 0.3 + (fbm(x * 0.2, y * 0.2, 16) - 0.5) * 0.6, x, y);
  });
  const trees: [number, number, number][] = [];
  const rt = seeded(17);
  for (let x = slopes.x0; x < slopes.x1; x += Math.max(2, S(2.4))) {
    const top = slopeTop(x);
    if (!isFinite(top)) continue;
    const bottom = forestEnd(x);
    for (let n = 0; n < 3; n++) {
      const y = top + rt() * (bottom - top);
      // Trees grow larger towards the viewer.
      const near = (y - Y(0.4)) / (Y(0.75) - Y(0.4));
      trees.push([x + rt() * S(2), y, S(3.5) + near * S(5) + rt() * S(2)]);
    }
  }
  trees.sort((a, b) => a[1] - b[1]);
  trees.forEach(([x, y, h], i) => pine(slopes, x, y, h, PINE, SNOW_ON, i));

  /* The village in the snow at the foot of the forest */
  const town = F.layer();
  town.paint(town.x0, town.x1, Y(0.7), H, (x, y) => {
    const top = Y(0.76) + S(3) * noise(x * 0.04, 4, 18);
    if (y < top) return null;
    const d = Math.abs(x - rc(y));
    if (d < rw(y) + 1) return null;
    return ramp(SNOW, 0.55 + ((y - top) / (H - top)) * 0.4 + (fbm(x * 0.07, y * 0.15, 19) - 0.5) * 0.45, x, y);
  });
  const windows: [number, number, number, number][] = [];
  const chimneys: [number, number][] = [];
  const rh = seeded(23);
  const spots: [number, number][] = [];
  const count = Math.max(7, Math.round(F.DW / 22));
  const size = (y: number) => S(10) + ((y - Y(0.78)) / (Y(0.98) - Y(0.78))) * S(6);
  for (let i = 0; i < count * 4 && spots.length < count; i++) {
    const x = X(0.08) + rh() * (X(0.92) - X(0.08));
    const y = Y(0.8) + rh() * (Y(0.98) - Y(0.8));
    const w = size(y);
    if (Math.abs(x + w / 2 - rc(y)) < rw(y) + w) continue;
    if (spots.some(([sx, sy]) => Math.abs(sx - x) < w * 1.5 && Math.abs(sy - y) < S(9))) continue;
    spots.push([x, y]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  spots.forEach(([x, y], i) => {
    const w = Math.round(size(y));
    F.tmp.clear();
    const out = house(F.tmp, Math.round(x), Math.round(y), w, Math.round(w * 0.7), WALLS[i % WALLS.length], true, i);
    F.tmp.outline("#2e2266", "#ffffff");
    F.tmp.blitTo(town);
    windows.push(...out.windows);
    if (out.chimney) chimneys.push(out.chimney);
    if (rh() < 0.4) foliage(town, x + w + S(3), y - S(3), S(2.5), S(3.5), FROST, 30 + i);
    else pine(town, x + w + S(3), y + 1, S(9) + rh() * S(5), PINE, SNOW_ON, 40 + i);
  });

  /* Big snowy pines and drifts in front */
  const fg = F.layer();
  for (const [fx, h, s] of kind === "strip" ? [[0.02, 60, 1], [0.97, 64, 2]] : [[0.03, 82, 1], [0.11, 52, 2], [0.95, 86, 3], [0.87, 56, 4]])
    pine(fg, X(fx), H + S(4), S(h), PINE, SNOW_ON, s * 7);
  fg.poly([[fg.x0, Y(0.9)], [X(0.22), Y(0.97)], [X(0.4), H + 2], [fg.x0, H + 2]], (x, y) => ramp(SNOW, 0.75 + (fbm(x * 0.08, y * 0.2, 4) - 0.5) * 0.5, x, y));
  fg.poly([[fg.x1, Y(0.92)], [X(0.8), Y(0.98)], [X(0.66), H + 2], [fg.x1, H + 2]], (x, y) => ramp(SNOW, 0.7 + (fbm(x * 0.08, y * 0.2, 5) - 0.5) * 0.5, x, y));
  fg.outline("#1a1e66", "#ffffff");

  const layers = { sky: sky.done(), peaks: peaks.done(), floor: floor.done(), slopes: slopes.done(), town: town.done(), fg: fg.done() };
  const snow = new Particles("snow", W, H, Math.round((W * H) / 1400), k, 31);
  const stars = Array.from({ length: Math.round(W / 10) }, (_, i) => [hash(i, 1, 9) * W, hash(i, 2, 9) * Y(0.32), i * 7] as const);
  const glints = Array.from({ length: 16 }, (_, i) => hash(i, 3, 9));
  const speed = H / 150;

  return {
    W,
    H,
    draw(ctx, f, p) {
      ctx.imageSmoothingEnabled = false;
      put(ctx, layers.sky, p, 0);
      for (const [x, y, ph] of stars) {
        const s = ((f + ph) >> 3) % 6;
        if (s === 0) continue;
        ctx.fillStyle = s === 3 ? "#ffffff" : "#d8d4ff";
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        if (s === 3 && k > 1) { ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); }
      }
      put(ctx, layers.peaks, p, 0.6);
      put(ctx, layers.floor, p, 1.2);
      // Light catching the ice, drifting downstream.
      ctx.fillStyle = "#ffffff";
      for (const g of glints) {
        const t = (f * 0.003 + g) % 1;
        const y = rTop + t * (H - rTop);
        ctx.fillRect(Math.round(F.cx(rc(y)) + p * 1.2 + (g - 0.5) * rw(y)), Math.round(y), 1 + Math.round(t * 2), 1);
      }
      put(ctx, layers.slopes, p, 1.6);
      put(ctx, layers.town, p, 2.4);
      // Warm windows flicker now and then.
      for (let i = 0; i < windows.length; i++) {
        if (hash(i, f >> 3, 4) > 0.12) continue;
        const [x, y, w, h] = windows[i];
        ctx.fillStyle = "#ffa84a";
        ctx.fillRect(Math.round(F.cx(x) + p * 2.4), y, w, h);
      }
      // Chimney smoke.
      chimneys.forEach(([x, y], i) => {
        for (let j = 0; j < 6; j++) {
          const age = (f * 0.5 + j * 7 + i * 13) % 42;
          if (age > 36) continue;
          ctx.fillStyle = age < 14 ? "#e2dcf6" : age < 26 ? "#c4bce8" : "#a49cd8";
          const sx = F.cx(x) + p * 2.4 + Math.sin((age + i * 5) / 6) * 2 * speed + age * 0.2 * speed;
          ctx.fillRect(Math.round(sx), Math.round(y - age * 0.6 * speed), age > 20 ? 2 : 1, 1);
        }
      });
      put(ctx, layers.fg, p, 4);
      snow.step(ctx, f, speed);
    },
  };
}
