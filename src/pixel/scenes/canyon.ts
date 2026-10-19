/**
 * Spring: a sunset canyon. Pink sky and a low sun over the sea, rock spires with a temple on the tallest,
 * cliffs on both sides with waterfalls, a bridge across the river, a cliff house, cherry blossom,
 * and a shadow warrior sliding along a rope between two trees.
 */
import { Layer, Particles, bayer, boulder, cloud, fbm, flock, foliage, hash, noise, ramp, seeded, shrubs, sprite } from "../engine";
import { Fall, frame, pagoda, put, roof, streaks, type Scene, type SceneKind } from "./common";

const SKY = ["#5d6fd8", "#6f77e2", "#857fea", "#9d8ef0", "#b896ee", "#d49ae4", "#ec9ad6", "#ff9fc4", "#ffb3b6", "#ffc8aa", "#ffd9a8"];
const GREEN = ["#1f4f4a", "#2f6b5e", "#3f8f6e", "#6fb87a", "#e8b04a", "#ffd56a"];
const RED = ["#6a1838", "#a8244a", "#e0365e", "#ff6a86", "#ffa0b0"];
const SAKURA = ["#a0306a", "#e0609a", "#ff9ac4", "#ffc8dc", "#fff0f6"];
const ROCK_FAR = ["#9a8ad6", "#ad9ce2", "#c2b0ec", "#d9c6f4"];
const ROCK_MID = ["#2a2878", "#3a3690", "#4b4aa8", "#6563c4", "#8a84dc", "#b3a7ee"];
const ROCK_NEAR = ["#141a5a", "#1c2470", "#28349a", "#3a4ab8", "#5464d2", "#7484e6", "#a0a8f2"];
const WALL = ["#8a7ac8", "#a894d8", "#c8b4ec", "#e0d0f8"];
const CLOUD = { line: "#b06fb8", shade: "#d98fcf", lo: "#f2aedb", mid: "#ffd0e6", hi: "#fff1f6" };
const WARRIOR = ["..ooo..", "...x...", "..xx...", "..xx...", "..xxx..", "..xxx..", "...xx..", "..x.x..", ".x...x."];

type Spire = [fx: number, ft: number, w: number, seed: number];

function spire(L: Layer, cx: number, top: number, bottom: number, w: number, pal: readonly string[], seed: number) {
  L.paint(cx - w * 1.7, cx + w * 1.7, top, bottom, (x, y) => {
    const t = (y - top) / (bottom - top);
    const cap = Math.min(1, t / 0.1);
    const half = w * (0.72 + 0.4 * t) * Math.sqrt(1 - (1 - cap) * (1 - cap)) + (noise(y * 0.15, seed * 3.7, seed) - 0.5) * w * 0.45;
    const dx = x - cx;
    if (half <= 0 || Math.abs(dx) > half) return null;
    const u = (dx + half) / (2 * half);
    const crack = fbm(x * 0.45, y * 0.07, seed) - 0.5;
    // Lit from the sun on the right.
    return ramp(pal, 0.15 + u * 0.7 + crack * 0.55 - t * 0.15, x, y);
  });
}

function cliffHouse(L: Layer, x0: number, base: number, w: number, h: number) {
  const x1 = x0 + w;
  const mid = Math.round(base - h * 0.48);
  const wall = (xa: number, xb: number, ya: number, yb: number) => L.paint(xa, xb, ya, yb, (x, y) => ramp(WALL, 0.85 - ((x - xa) / (xb - xa)) * 0.6, x, y));
  wall(x0, x1, mid, base);
  for (let wx = x0 + 2; wx + 2 <= x1 - 2; wx += 5) {
    L.rect(wx, wx + 2, mid + 2, base - 2, "#ffd48a");
    L.rect(wx + 1, wx + 1, mid + 2, base - 2, "#e0a860");
  }
  L.rect(x0 - 1, x1 + 1, base - 1, base, "#3a3a80");
  for (let x = x0 - 1; x <= x1 + 1; x += 3) L.set(x, base - 2, "#3a3a80");
  roof(L, x0 + w / 2, mid - 3, mid, w / 2 - 1, w / 2 + 2, "#9aa8ec", "#6a78c8", "#3a4090");
  const ux0 = x0 + Math.round(w * 0.2), ux1 = x1 - Math.round(w * 0.15);
  const utop = mid - 3 - Math.max(3, Math.round(h * 0.34));
  wall(ux0, ux1, utop, mid - 4);
  for (let wx = ux0 + 2; wx + 2 <= ux1 - 1; wx += 5) L.rect(wx, wx + 1, utop + 1, mid - 5, "#ffd48a");
  roof(L, (ux0 + ux1) / 2, utop - 4, utop, 2, (ux1 - ux0) / 2 + 3, "#9aa8ec", "#5d6ab8", "#2f3478");
}

export function canyon(W: number, H: number, kind: SceneKind): Scene {
  const F = frame(W, H, 1.25, 0.45);
  const { X, Y, S, k } = F;

  /* Sky, sun and streaks of cloud */
  const sky = F.layer();
  const horizon = Y(0.63);
  sky.paint(sky.x0, sky.x1, 0, H - 1, (x, y) => ramp(SKY, y / horizon, x, y));
  const sunX = X(0.7), sunY = Y(0.5), sunR = S(19);
  sky.paint(sunX - sunR * 1.7, sunX + sunR * 1.7, sunY - sunR * 1.7, sunY + sunR * 1.7, (x, y) => {
    const d = Math.hypot(x - sunX, y - sunY);
    if (d <= sunR) return ramp(["#ffe39a", "#fff0bc", "#fff8dc", "#fffdf2"], 1.05 - (d / sunR) * 0.7, x, y);
    const g = 1 - (d - sunR) / (sunR * 0.65);
    return g > 0 && g * 0.7 > bayer(x, y) ? "#ffe2b8" : null;
  });
  const thick = Math.max(1, Math.round(S(1.2)));
  streaks(sky, ([[0.12, 0.05, 0.3, "#8d8cec"], [0.18, 0.55, 0.85, "#a99af0"], [0.3, 0.22, 0.48, "#c99ae8"], [0.42, 0.46, 0.6, "#f4a6d6"], [0.46, 0.8, 0.98, "#ffb8d0"]] as const).map(
    ([y, a, b, c]) => [Math.round(Y(y)), X(a), X(b), c] as [number, number, number, string]), thick);

  /* Cumulus, drifting slowly */
  const clouds = F.layer();
  const C = (fx: number, fyBase: number, puffs: [number, number, number][]) =>
    cloud(clouds, F.tmp, puffs.map(([dx, dy, r]) => [X(fx) + S(dx), Y(fyBase) + S(dy), S(r)]), Y(fyBase), CLOUD, Math.round(fx * 100));
  C(0.68, 0.6, [[-30, -6, 9], [-18, -12, 12], [-2, -9, 10], [13, -15, 13], [29, -9, 10], [42, -5, 7]]);
  C(0.42, 0.32, [[-14, -5, 7], [-4, -9, 9], [8, -7, 8], [18, -4, 6]]);
  C(0.1, 0.6, [[-20, -6, 8], [-6, -11, 11], [8, -8, 9], [20, -5, 7]]);
  C(0.93, 0.2, [[-12, -6, 8], [1, -10, 10], [14, -6, 8]]);
  const cloudCanvas = clouds.done();

  /* The sea and far islands */
  const sea = F.layer();
  const seaBot = Y(0.86);
  sea.paint(sea.x0, sea.x1, horizon, seaBot, (x, y) => {
    const t = (y - horizon) / (seaBot - horizon);
    if (y % 2 === 0 && Math.abs(x - sunX) < sunR * (0.9 - t * 0.5) && hash(Math.round(x / 3), y, 4) > 0.55) return "#fff0d0";
    return ramp(["#ffd2c2", "#f8bcd2", "#eaa8dc", "#d39ce6", "#b8a4f0", "#9fc4f6", "#8fd6f6"], t + (noise(x * 0.05, y * 0.5, 2) - 0.5) * 0.2, x, y);
  });
  const island = (xa: number, xb: number, h: number, seed: number) =>
    sea.paint(xa, xb, horizon - h, horizon + S(2), (x, y) => {
      const top = horizon - h * Math.sin((Math.PI * (x - xa)) / (xb - xa)) * (0.6 + 0.4 * noise(x * 0.08, 0, seed));
      if (y < top) return null;
      return y - top < S(1.2) ? "#e8b4e8" : ramp(["#a983d0", "#bb90d6", "#cc9edc"], 0.5 + (noise(x * 0.1, y * 0.2, seed) - 0.5) * 0.6, x, y);
    });
  island(X(0.18), X(0.46), S(7), 3);
  island(X(0.52), X(0.6), S(3), 4);
  island(X(0.76), X(1.05), S(9), 5);

  /* Far spires, softened by haze */
  const far = F.layer();
  for (const [fx, ft, w] of [[0.3, 0.47, 5], [0.35, 0.53, 4], [0.585, 0.5, 4], [0.62, 0.44, 5], [0.665, 0.55, 3], [0.22, 0.55, 4]])
    spire(far, X(fx), Y(ft), Y(0.84), S(w), ROCK_FAR, Math.round(fx * 100));
  const h0 = Y(0.64), h1 = Y(0.84);
  far.paint(far.x0, far.x1, h0, h1, (x, y) => (far.has(x, y) && (y - h0) / (h1 - h0) > bayer(x, y) ? "#ebb6dc" : null));

  /* Middle spires with trees, and the temple on the tallest */
  const mid = F.layer();
  const spires: Spire[] = [[0.42, 0.2, 13, 1], [0.53, 0.36, 7, 2], [0.33, 0.4, 6, 3], [0.645, 0.38, 4.5, 4], [0.58, 0.6, 3, 5]];
  for (const [fx, ft, w, s] of spires) {
    F.tmp.clear();
    spire(F.tmp, X(fx), Y(ft), Y(0.98), S(w), ROCK_MID, s * 13);
    F.tmp.outline("#232070", "#f6c6ea");
    F.tmp.blitTo(mid);
  }
  for (const [fx, ft, w, s] of spires) {
    const cx = X(fx), top = Y(ft);
    foliage(mid, cx, top + S(2), S(w) * 0.95, S(3.5), GREEN, s);
    const r = seeded(s * 7);
    for (let i = 0; i < 3; i++) {
      const y = top + S(10) + r() * (Y(0.85) - top - S(10));
      const side = r() < 0.5 ? -1 : 1;
      foliage(mid, cx + side * S(w) * 0.8, y, S(w) * 0.55, S(2.5), r() < 0.25 ? RED : GREEN, s * 10 + i);
    }
  }
  foliage(mid, X(0.42) - S(9), Y(0.2) + S(2), S(3), S(3), RED, 71);
  if (S(13) >= 14) pagoda(mid, X(0.42), Math.round(Y(0.2) + S(2)), 1);

  /* The river, coming toward us */
  const river = F.layer();
  const rTop = Y(0.72);
  const rc = (y: number) => X(0.5) + S(4) * Math.sin((y - rTop) / S(12));
  const rw = (y: number) => S(3) + ((y - rTop) / (H - rTop)) * (0.18 * F.DW - S(3));
  river.paint(river.x0, river.x1, rTop, H, (x, y) => {
    const t = (y - rTop) / (H - rTop);
    const half = rw(y) + (noise(y * 0.2, 1, 8) - 0.5) * S(3);
    const d = Math.abs(x - rc(y));
    if (d > half) return null;
    if (half - d < 1.5 && hash(x, y, 2) > 0.4) return "#e8f8ff";
    return ramp(["#2a7ad8", "#2f8ae0", "#3fa6ee", "#5fc0f4", "#8fd6f6", "#bfe8ff"], 0.95 - t * 0.8 + (fbm(x * 0.08, y * 0.35, 6) - 0.5) * 0.35, x, y);
  });
  F.tmp.clear();
  spire(F.tmp, X(0.56), Y(0.84), H + S(4), S(6), ROCK_MID, 91);
  F.tmp.outline("#232070", "#f6c6ea");
  F.tmp.blitTo(river);
  foliage(river, X(0.56), Y(0.84) + S(2), S(5), S(3), GREEN, 92);

  /* Cliffs on both sides */
  const cliffs = F.layer();
  const lTop = (x: number) => (x < X(0.07) ? Y(0.42) : Y(0.635)) + S(3) * noise(x * 0.06, 0, 21);
  const lRight = (y: number) => X(0.27) + (y - Y(0.62)) * 0.12 + S(5) * (noise(y * 0.07, 3, 22) - 0.5);
  F.tmp.clear();
  F.tmp.paint(F.tmp.x0, X(0.42), Y(0.38), H, (x, y) => {
    const r = lRight(y);
    if (x > r || y < lTop(x)) return null;
    const high = y < Y(0.64) + S(3);
    const face = high ? X(0.07) : r;
    const u = 1 - Math.min(1, (face - x) / S(high ? 10 : 26));
    // Boulders lit from the sun, upper right.
    const b = boulder(x, y, S(9), 23, 0.7, -0.7, 1.5);
    if (b.crevice) return ROCK_NEAR[1];
    return ramp(ROCK_NEAR, 0.22 + u * 0.4 + b.lit * 0.9 + (fbm(x * 0.3, y * 0.3, 24) - 0.5) * 0.25, x, y);
  });
  F.tmp.outline("#10164a", "#f0a8d8");
  F.tmp.blitTo(cliffs);

  const rTopF = (x: number) => (x > X(0.965) ? Y(0.2) : x > X(0.855) ? Y(0.5) : Y(0.6)) + S(3) * noise(x * 0.07, 0, 31);
  const rLeft = (y: number) => X(0.76) - (y - Y(0.58)) * 0.1 + S(5) * (noise(y * 0.07, 5, 32) - 0.5);
  F.tmp.clear();
  F.tmp.paint(X(0.55), F.tmp.x1, Y(0.18), H, (x, y) => {
    const l = rLeft(y);
    if (x < l || y < rTopF(x)) return null;
    const b = boulder(x, y, S(9), 33, 0.7, -0.7, 1.5);
    if (b.crevice) return ROCK_NEAR[1];
    return ramp(ROCK_NEAR, 0.3 + b.lit * 0.9 + (fbm(x * 0.3, y * 0.3, 34) - 0.5) * 0.25 + (x - l < S(3) ? 0.15 : 0), x, y);
  });
  F.tmp.outline("#10164a", "#ffc0d8");
  F.tmp.blitTo(cliffs);

  // Greenery along the tops and down the faces.
  shrubs(cliffs, X(-0.02), X(0.26), lTop, Math.max(4, Math.round(F.DW / 45)), S(4), GREEN, 41);
  shrubs(cliffs, X(-0.02), X(0.07), lTop, 2, S(3), GREEN, 42);
  shrubs(cliffs, X(0.75), X(1.02), rTopF, Math.max(4, Math.round(F.DW / 50)), S(4), GREEN, 51);
  const ledges = seeded(61);
  for (let i = 0; i < 14; i++) {
    const y = Y(0.68) + ledges() * (H - Y(0.68));
    const x = X(0.02) + ledges() * (lRight(y) - X(0.02));
    foliage(cliffs, x, y, S(3) + ledges() * S(3), S(2) + ledges() * S(1.5), ledges() < 0.25 ? RED : GREEN, 62 + i);
    const y2 = Y(0.64) + ledges() * (H - Y(0.64));
    foliage(cliffs, rLeft(y2) + S(2), y2, S(3), S(2), GREEN, 72 + i);
  }

  // The rope trees, a cherry tree, red maples.
  const ropeA: [number, number] = [X(0.21), lTop(X(0.21)) - S(13)];
  const ropeB: [number, number] = [X(0.84), rTopF(X(0.84)) - S(13)];
  for (const [tx, ty] of [ropeA, ropeB]) {
    cliffs.rect(tx - 1, tx, ty, ty + S(13), "#2a1838");
    foliage(cliffs, tx, ty - S(1), S(4.5), S(4), GREEN, Math.round(tx));
  }
  const ropeY = (x: number) => {
    const t = (x - ropeA[0]) / (ropeB[0] - ropeA[0]);
    return ropeA[1] + t * (ropeB[1] - ropeA[1]) + S(9) * Math.sin(Math.PI * t);
  };
  for (let x = Math.round(ropeA[0]); x <= ropeB[0]; x++) cliffs.set(x, ropeY(x), "#2a1e48");
  cliffs.rect(X(0.115), X(0.115) + 1, lTop(X(0.115)) - S(7), lTop(X(0.115)), "#3a2240");
  foliage(cliffs, X(0.115), lTop(X(0.115)) - S(9), S(7), S(5), SAKURA, 43);
  foliage(cliffs, X(0.03), lTop(X(0.03)) - S(3), S(3), S(3), RED, 44);
  if (kind !== "strip") {
    cliffHouse(cliffs, Math.round(X(0.875)), Math.round(rTopF(X(0.9))), Math.round(S(20)), Math.round(S(15)));
    foliage(cliffs, X(0.865), rTopF(X(0.865)) - S(3), S(3.5), S(3), RED, 45);
  }

  // The bridge.
  F.tmp.clear();
  const bx0 = Math.round(lRight(Y(0.66)) - S(2)), bx1 = Math.round(rLeft(Y(0.64)) + S(2));
  const T = Math.max(2, Math.round(S(2.4)));
  for (let x = bx0; x <= bx1; x++) {
    const t = (x - bx0) / (bx1 - bx0);
    const d = Math.round(Y(0.655) - S(3) * Math.sin(Math.PI * t));
    const rail = Math.round(d - S(4));
    F.tmp.set(x, rail, "#ffd0d0");
    if ((x - bx0) % Math.max(3, Math.round(S(5))) === 0) F.tmp.rect(x, x, rail, d - 1, "#a05a7a");
    F.tmp.set(x, d, "#f6c0c0");
    F.tmp.rect(x, x, d + 1, d + T, x % 2 ? "#b8687e" : "#a85e76");
    F.tmp.set(x, d + T, "#8a4a6a");
    const ribY = Math.round(d + T + 1 + S(22) * (1 - Math.sin(Math.PI * t)));
    if ((x - bx0) % Math.max(3, Math.round(S(6))) === 0) F.tmp.rect(x, x, d + T, ribY, "#6a4a90");
    F.tmp.rect(x, x, ribY, ribY + Math.max(1, Math.round(S(2))), "#5a3f8a");
    F.tmp.set(x, ribY, "#7a5aa8");
  }
  F.tmp.outline("#2a1e58", "#ffe0e8");
  F.tmp.blitTo(cliffs);

  const fallA = new Fall(Math.round(X(0.15)), Math.round(lTop(X(0.15)) + 1), H, Math.max(2, Math.round(S(4))), 1);
  const fallB = new Fall(Math.round(X(0.035)), Math.round(lTop(X(0.035)) + 1), Math.round(Y(0.645)), Math.max(2, Math.round(S(3))), 2);

  /* Foreground blossom and bushes */
  const fg = F.layer();
  foliage(fg, X(0.03), H - S(2), S(20), S(12), SAKURA, 81);
  foliage(fg, X(0.13), H, S(9), S(6), RED, 83);
  foliage(fg, X(0.98), H - S(1), S(18), S(10), GREEN, 82);
  fg.outline("#2a1240", "#fff0f6");

  const layers = { sky: sky.done(), sea: sea.done(), far: far.done(), mid: mid.done(), river: river.done(), cliffs: cliffs.done(), fg: fg.done() };
  const petals = new Particles("petal", W, H, Math.round((W * H) / 2600), k, 11);
  const wind = new Particles("wind", W, H, 5, k, 12);
  const flowSeeds = Array.from({ length: 34 }, (_, i) => [hash(i, 1, 1), hash(i, 2, 1) * 1.6 - 0.8] as const);
  const speed = H / 150;

  return {
    W,
    H,
    draw(ctx, f, p) {
      ctx.imageSmoothingEnabled = false;
      put(ctx, layers.sky, p, 0);
      const drift = (f * 0.03 * speed) % (W + 12);
      put(ctx, cloudCanvas, p, 0.5, -drift);
      put(ctx, cloudCanvas, p, 0.5, W + 12 - drift);
      put(ctx, layers.sea, p, 0.5);
      // The sun glitters on the sea.
      for (let i = 0; i < 18; i++) {
        const t = f >> 2;
        const x = sunX + (hash(i, t, 3) - 0.5) * sunR * 1.6;
        const y = horizon + 2 + hash(i, t, 4) * (Y(0.78) - horizon);
        ctx.fillStyle = "#fffbe8";
        ctx.fillRect(Math.round(F.cx(x) + p * 0.5), Math.round(y), 2, 1);
      }
      put(ctx, layers.far, p, 1);
      flock(ctx, f, W, Math.round(Y(0.14)), k, "#3a2a6a", 0.3, 0, 3);
      put(ctx, layers.mid, p, 2);
      put(ctx, layers.river, p, 2.5);
      // Water flowing toward us.
      ctx.fillStyle = "#e8f8ff";
      for (const [phase, across] of flowSeeds) {
        const t = (f * 0.004 * 1 + phase) % 1;
        const y = rTop + t * t * (H - rTop);
        const x = rc(y) + across * rw(y) * 0.8;
        ctx.fillRect(Math.round(F.cx(x) + p * 2.5), Math.round(y), 1, 1 + Math.round(t * S(3)));
      }
      put(ctx, layers.cliffs, p, 3);
      fallA.draw(ctx, f, F.ox, Math.round(p * 3), 2 * speed);
      fallB.draw(ctx, f, F.ox, Math.round(p * 3), 2 * speed);
      fallA.foam(ctx, f, F.ox, Math.round(p * 3), S(5));
      fallB.foam(ctx, f, F.ox, Math.round(p * 3), S(3));

      // The warrior slides across, rests, and slides back.
      const cyc = f % 260;
      const go = cyc < 110, back = cyc >= 130 && cyc < 240;
      const t = go ? cyc / 110 : cyc < 130 ? 1 : back ? 1 - (cyc - 130) / 110 : 0;
      const e = t * t * (3 - 2 * t);
      const hx = ropeA[0] + e * (ropeB[0] - ropeA[0]);
      const hy = ropeY(hx) + 1;
      const ox = Math.round(p * 3) - F.ox;
      sprite(ctx, WARRIOR, { o: "#7a3f55", x: "#120c2e" }, hx + ox - 3 * k, hy, k, back);
      if (go || back) {
        const dir = back ? -1 : 1;
        const fl = (f >> 2) % 2;
        ctx.fillStyle = "#ff5d7a";
        for (const [dx, dy] of [[2, 4], [3, 4 + fl], [4, 5 - fl]]) ctx.fillRect(Math.round(hx + ox - dir * dx * k), Math.round(hy + dy * k), k, k);
      }

      flock(ctx, f, W, Math.round(Y(0.3)), k, "#fff6ff", 0.45, W * 0.6, 4);
      put(ctx, layers.fg, p, 4.5);
      petals.step(ctx, f, speed);
      wind.step(ctx, f, speed);
    },
  };
}
