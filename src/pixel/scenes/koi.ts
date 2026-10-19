/**
 * Autumn: a koi pond under a canopy of turning leaves, crossed by an arched wooden bridge.
 * Koi swim in loops, ripples spread, leaves fall and float, and sunlight flickers through the trees.
 */
import { Layer, Particles, fbm, foliage, hash, noise, ramp, seeded } from "../engine";
import { frame, put, type Scene, type SceneKind } from "./common";

const GREEN = ["#0f2418", "#173822", "#24512c", "#3a6e34", "#5a8f3e", "#8fb85a"];
const AUTUMN = ["#3a1a10", "#6a2a14", "#a8401c", "#d8682a", "#f0963a", "#ffc45a"];
const GOLD = ["#4a3010", "#7a5418", "#b88a2a", "#e0b84a", "#fff08a"];
const BARK = ["#140c08", "#22140c", "#3a2414", "#58381e"];
const STONE = ["#2a2622", "#45403a", "#625a50", "#857a6a", "#a89c86", "#c8bea6"];
const ROCK = ["#2a2018", "#4a3a28", "#6e5636", "#957548", "#bf9a62", "#e0c08a"];
const WOOD = ["#2a1408", "#4a2410", "#6e3818", "#965024", "#bc6e34", "#dc9248", "#f4b868"];
const WATER = ["#0a2426", "#0f3234", "#154242", "#1d5450", "#276860", "#3a8070", "#5aa08a"];
const PADS = ["#2a6a2a", "#3f8a3a", "#5fae4a", "#8fd06a"];
const KOI = [
  { head: "#ffffff", body: ["#ffffff", "#ff5a2a", "#ffffff", "#ff5a2a"], tail: "#ffd0c0" },
  { head: "#ffb070", body: ["#ff7a2a", "#ff7a2a", "#ff9a4a", "#ff7a2a"], tail: "#ffb070" },
  { head: "#fff0b0", body: ["#ffcf5a", "#ffe08a", "#ffcf5a", "#f0b040"], tail: "#fff0b0" },
  { head: "#ffffff", body: ["#ffffff", "#ffffff", "#ff4a3a", "#ffffff"], tail: "#ffe0e0" },
];

function rockBlob(L: Layer, cx: number, cy: number, rx: number, ry: number, seed: number) {
  L.paint(cx - rx - 2, cx + rx + 2, cy - ry - 2, cy + ry + 2, (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy > 1 - 0.25 * noise(x * 0.3, y * 0.3, seed)) return null;
    return ramp(ROCK, 0.7 - dy * 0.45 - dx * 0.25 + (fbm(x * 0.4, y * 0.4, seed) - 0.5) * 0.5, x, y);
  });
}

export function koi(W: number, H: number, kind: SceneKind): Scene {
  const F = frame(W, H, 1.25, 0.5);
  const { X, Y, S, k } = F;
  const water = Y(0.6);
  const strip = kind === "strip";

  /* The canopy: trunks, then layers of leaves */
  const canopy = F.layer();
  canopy.paint(canopy.x0, canopy.x1, 0, Y(0.62), (x, y) => ramp(["#081410", "#0d1c14", "#132a1c"], fbm(x * 0.05, y * 0.05, 1) + (y / H) * 0.3, x, y));
  for (const [fx, w] of [[0.05, 5], [0.29, 3.5], [0.72, 4], [0.94, 5.5]] as const) {
    const cx = X(fx), hw = S(w);
    canopy.paint(cx - hw, cx + hw, 0, Y(0.6), (x, y) => {
      const edge = hw * (0.85 + 0.15 * noise(y * 0.1, fx * 10, 2));
      if (Math.abs(x - cx) > edge) return null;
      return ramp(BARK, 0.8 - ((x - cx + edge) / (2 * edge)) * 0.7 + (fbm(x * 0.6, y * 0.08, 3) - 0.5) * 0.5, x, y);
    });
  }
  const rl = seeded(7);
  const pick = () => { const v = rl(); return v < 0.42 ? AUTUMN : v < 0.62 ? GOLD : GREEN; };
  for (const [y0, y1, size] of [[-0.06, 0.16, 16], [0.12, 0.32, 13], [0.28, 0.48, 10]] as const) {
    const step = S(size) * 1.3;
    for (let x = canopy.x0 - S(8); x < canopy.x1 + S(8); x += step * (0.6 + rl() * 0.6)) {
      const s = S(size) * (0.7 + rl() * 0.6);
      foliage(canopy, x, Y(y0) + rl() * (Y(y1) - Y(y0)), s, s * 0.7, pick(), Math.round(x + y0 * 100));
    }
  }
  // Sun flecks through the leaves.
  canopy.paint(canopy.x0, canopy.x1, 0, Y(0.5), (x, y) => (noise(x * 0.09, y * 0.09, 4) > 0.82 && hash(x, y, 5) > 0.8 && canopy.has(x, y) ? "#fff2a0" : null));

  /* The far bank: a stone wall with bushes */
  const bank = F.layer();
  const wallTop = (x: number) => Y(0.48) + S(2) * noise(x * 0.05, 0, 9);
  bank.paint(bank.x0, bank.x1, Y(0.44), water + S(2), (x, y) => {
    if (y < wallTop(x)) return null;
    const bw = S(5), bh = S(3);
    const row = Math.floor(y / bh);
    const cx = Math.floor((x + (row % 2) * bw * 0.5) / bw);
    const fx = ((x + (row % 2) * bw * 0.5) % bw) / bw, fy = (y % bh) / bh;
    if (fx < 0.12 || fy < 0.18) return "#1a1612";
    return ramp(STONE, 0.3 + hash(cx, row, 11) * 0.5 - fy * 0.25, x, y);
  });
  for (let x = bank.x0; x < bank.x1; x += S(9)) foliage(bank, x + rl() * S(4), wallTop(x) - S(1), S(6), S(3.5), rl() < 0.5 ? GREEN : AUTUMN, Math.round(x) + 300);

  /* The pond */
  const pond = F.layer();
  pond.paint(pond.x0, pond.x1, water, H, (x, y) => {
    const t = (y - water) / (H - water);
    const ripple = fbm(x * 0.05, y * 0.55, 21) - 0.5;
    if (ripple > 0.28 && hash(x, y, 22) > 0.4) return "#5aa08a";
    return ramp(WATER, 0.25 + t * 0.5 + ripple * 0.5, x, y);
  });

  /* The bridge, with its reflection */
  const bridge = F.layer();
  const bx0 = X(strip ? 0.07 : 0.1), bx1 = X(strip ? 0.93 : 0.9);
  const rise = S(strip ? 10 : 15);
  const deck = (x: number) => Y(0.58) - rise * Math.sin((Math.PI * (x - bx0)) / (bx1 - bx0));
  const plank = Math.max(2, Math.round(S(2.2)));
  const deckH = Math.max(3, Math.round(S(4)));
  const sideH = Math.max(2, Math.round(S(3)));
  const railH = Math.max(5, Math.round(S(9)));
  const postGap = Math.max(10, Math.round(S(17)));
  F.tmp.clear();
  for (let x = Math.round(bx0); x <= bx1; x++) {
    const d = Math.round(deck(x));
    // Deck boards seen from just above.
    for (let y = d - deckH; y < d; y++) F.tmp.set(x, y, x % plank === 0 ? WOOD[2] : ramp(WOOD, 0.62 + (hash(Math.floor(x / plank), 3, 1) - 0.5) * 0.35 + ((d - y) / deckH) * 0.2, x, y));
    for (let y = d; y < d + sideH; y++) F.tmp.set(x, y, ramp(WOOD, 0.42 - ((y - d) / sideH) * 0.3, x, y));
    // Rails.
    const top = d - deckH - railH;
    F.tmp.set(x, top, WOOD[6]);
    F.tmp.set(x, top + 1, WOOD[4]);
    F.tmp.set(x, Math.round(top + railH * 0.5), WOOD[4]);
    const dx = Math.round(x - bx0);
    if (dx % Math.max(4, Math.round(S(4))) === 0) F.tmp.rect(x, x, top + 2, d - deckH - 1, WOOD[3]);
    if (dx % postGap === 0 || x >= bx1 - 1) {
      const pw = Math.max(2, Math.round(S(2.5)));
      F.tmp.paint(x, x + pw - 1, top - Math.round(S(2)), d + sideH, (px, py) => ramp(WOOD, 0.8 - ((px - x) / pw) * 0.5 - (py < top ? -0.2 : 0), px, py));
    }
  }
  // Legs into the water.
  for (const t of [0.14, 0.32, 0.68, 0.86]) {
    const x = Math.round(bx0 + t * (bx1 - bx0));
    const pw = Math.max(2, Math.round(S(2.6)));
    F.tmp.paint(x, x + pw, deck(x) + sideH, water + S(5), (px, py) => ramp(WOOD, 0.5 - ((px - x) / pw) * 0.4, px, py));
  }
  F.tmp.outline("#1e0e06", "#ffd89a");
  F.tmp.blitTo(bridge);
  // The reflection, broken up by ripples.
  for (let y = Math.round(water); y < H; y++) {
    if (y % 2) continue;
    const src = Math.round(2 * water - y);
    for (let x = Math.round(bx0) - 4; x <= bx1 + 4; x++) {
      const sx = x + Math.round(Math.sin(y * 0.6) * 1.5);
      if (bridge.has(sx, src)) pond.set(x, y, y - water < S(10) ? "#3a2a18" : "#2a3020");
    }
  }

  /* Rocks, reeds and pads on the near banks */
  const near = F.layer();
  const rr = seeded(31);
  for (let i = 0; i < 6; i++) {
    const pw = S(4) + rr() * S(5);
    const px = X(0.15) + rr() * (X(0.85) - X(0.15)), py = Y(0.68) + rr() * (H - Y(0.68));
    near.paint(px - pw, px + pw, py - pw * 0.4, py + pw * 0.4, (x, y) => {
      const dx = (x - px) / pw, dy = (y - py) / (pw * 0.4);
      if (dx * dx + dy * dy > 1) return null;
      if (dx > 0.2 && Math.abs(dy) < 0.25) return null; // the notch in a lily pad
      return ramp(PADS, 0.7 - dy * 0.4 + (hash(x, y, i) - 0.5) * 0.3, x, y);
    });
  }
  F.tmp.clear();
  rockBlob(F.tmp, X(0.04), Y(0.82), S(16), S(10), 41);
  rockBlob(F.tmp, X(0.15), Y(0.92), S(12), S(7), 42);
  rockBlob(F.tmp, X(0.93), Y(0.7), S(13), S(7), 43);
  rockBlob(F.tmp, X(0.99), Y(0.84), S(15), S(10), 44);
  F.tmp.outline("#1a120a", "#f0d8a0");
  F.tmp.blitTo(near);
  for (const [xa, xb] of [[X(-0.02), X(0.12)], [X(0.88), X(1.02)]]) {
    for (let x = Math.round(xa); x < xb; x += 2) {
      const h = S(6) + rr() * S(10);
      const base = Y(0.66) + rr() * S(8);
      for (let i = 0; i < h; i++) near.set(x + Math.round(Math.sin(i / 4 + x) * 0.6), base - i, ramp(GREEN, 0.3 + (i / h) * 0.7, x, base - i));
    }
  }

  /* Overhanging leaves in the corners */
  const fg = F.layer();
  foliage(fg, X(0.0), Y(0.02), S(22), S(13), AUTUMN, 61);
  foliage(fg, X(1.0), Y(0.0), S(20), S(12), GOLD, 62);
  if (!strip) foliage(fg, X(0.98), H, S(16), S(10), GREEN, 63);
  fg.outline("#1a0a04", "#ffe0a0");

  const layers = { canopy: canopy.done(), bank: bank.done(), pond: pond.done(), bridge: bridge.done(), near: near.done(), fg: fg.done() };
  const leaves = new Particles("leaf", W, H, Math.round((W * H) / 2600), k, 41);
  const rf = seeded(51);
  const fish = Array.from({ length: strip ? 5 : 8 }, (_, i) => ({
    cx: X(0.2) + rf() * (X(0.8) - X(0.2)),
    cy: Y(0.72) + rf() * (H - Y(0.72) - S(6)),
    rx: S(10) + rf() * S(30),
    ph: rf() * Math.PI * 2,
    w: (0.012 + rf() * 0.016) * (rf() < 0.5 ? -1 : 1),
    look: KOI[i % KOI.length],
  }));
  const floaters = Array.from({ length: 7 }, (_, i) => [hash(i, 1, 6), Y(0.64) + hash(i, 2, 6) * (H - Y(0.66)), i] as const);
  const speed = H / 150;

  return {
    W,
    H,
    draw(ctx, f, p) {
      ctx.imageSmoothingEnabled = false;
      put(ctx, layers.canopy, p, 0.4);
      // Sunlight flickers through the leaves.
      ctx.fillStyle = "#fff6c0";
      for (let i = 0; i < 24; i++) {
        if (hash(i, f >> 2, 3) > 0.5) continue;
        ctx.fillRect(Math.round(hash(i, 1, 4) * W), Math.round(hash(i, 2, 4) * Y(0.45)), 1, 1);
      }
      put(ctx, layers.bank, p, 0.9);
      put(ctx, layers.pond, p, 1.4);
      const dp = Math.round(p * 1.4) - F.ox;
      // Ripples.
      for (let i = 0; i < 3; i++) {
        const cycle = Math.floor((f + i * 37) / 70);
        const age = (f + i * 37) % 70;
        if (age > 30) continue;
        const x = X(0.15) + hash(cycle, i, 7) * (X(0.85) - X(0.15)) + dp;
        const y = Y(0.68) + hash(cycle, i, 8) * (H - Y(0.7));
        const r = age * 0.45 * speed;
        ctx.fillStyle = age < 15 ? "#9ad8c0" : "#5aa08a";
        for (let a = 0; a < 14; a++) {
          const ang = (a / 14) * Math.PI * 2;
          ctx.fillRect(Math.round(x + Math.cos(ang) * r), Math.round(y + Math.sin(ang) * r * 0.4), 1, 1);
        }
      }
      // Koi.
      for (const q of fish) {
        const a = q.ph + f * q.w;
        const x = q.cx + Math.cos(a) * q.rx + dp;
        const y = q.cy + Math.sin(a) * q.rx * 0.32;
        // Heading is the derivative of the path.
        let hx = -Math.sin(a) * q.rx * Math.sign(q.w), hy = Math.cos(a) * q.rx * 0.32 * Math.sign(q.w);
        const len = Math.hypot(hx, hy) || 1;
        hx /= len; hy /= len;
        const seg = 5;
        ctx.fillStyle = "#0a2224";
        for (let s = 0; s < seg; s++) ctx.fillRect(Math.round(x - hx * s * k + k), Math.round(y - hy * s * k + k), k, k);
        for (let s = 0; s < seg; s++) {
          ctx.fillStyle = s === 0 ? q.look.head : q.look.body[(s - 1) % 4];
          const bx = Math.round(x - hx * s * k), by = Math.round(y - hy * s * k);
          ctx.fillRect(bx, by, k, k);
          if (s > 0 && s < 4) ctx.fillRect(Math.round(bx - hy * k), Math.round(by + hx * k), k, k);
        }
        const wag = Math.sin(f / 2 + q.ph) * 1.2;
        const tx = x - hx * seg * k, ty = y - hy * seg * k;
        ctx.fillStyle = q.look.tail;
        ctx.fillRect(Math.round(tx - hy * (1 + wag) * k), Math.round(ty + hx * (1 + wag) * k), k, k);
        ctx.fillRect(Math.round(tx + hy * (1 - wag) * k), Math.round(ty - hx * (1 - wag) * k), k, k);
      }
      // Leaves floating on the water.
      for (const [fx0, y, i] of floaters) {
        const x = ((fx0 * W + f * 0.05 * speed) % (W + 10)) - 5;
        ctx.fillStyle = i % 2 ? "#f0963a" : "#d8682a";
        ctx.fillRect(Math.round(x), Math.round(y + Math.sin((f + i * 9) / 14)), 2 * k, k);
      }
      put(ctx, layers.bridge, p, 1.8);
      put(ctx, layers.near, p, 2.6);
      put(ctx, layers.fg, p, 4);
      leaves.step(ctx, f, speed);
    },
  };
}
