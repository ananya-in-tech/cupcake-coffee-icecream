import { Layer, bayer, boulder, cloud, fbm, foliage, hash, noise, ramp, seeded, shrubs } from "../engine";
import { BRIDGE, DH, DW, HORIZON, POSTS, deckY, leftCliffEdge, leftCliffTop, railY, rightCliffEdge } from "./geometry";
import { Fall, hut, lantern, mistBank, tower, type Glow } from "./parts";
import { mix, type Palette } from "./palettes";

export interface Star { x: number; y: number; big: boolean }

export interface Painted {
  pal: Palette;
  sky: HTMLCanvasElement;
  cloudsFar: HTMLCanvasElement;
  cloudsNear: HTMLCanvasElement;
  /** Far mountains, the sea, the tall rock spires: nothing here moves. */
  backdrop: HTMLCanvasElement;
  mistMid: HTMLCanvasElement;
  /** Rocks standing in the sea. */
  rocks: HTMLCanvasElement;
  cliffs: HTMLCanvasElement;
  bridge: HTMLCanvasElement;
  fg: HTMLCanvasElement;
  mistLow: HTMLCanvasElement;
  falls: Fall[];
  glows: Glow[];
  stars: Star[];
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Paints one object into a scratch layer, outlines it, and copies it onto `dest`. */
function makeObj(tmp: Layer, pal: Palette) {
  return (dest: Layer, draw: (L: Layer) => void, side = pal.line, top = pal.rim) => {
    tmp.clear();
    draw(tmp);
    tmp.outline(side, top);
    tmp.blitTo(dest);
  };
}

/** A tall karst spire: a rounded top, widening to the base, striped with cracks and lit from the right. */
function spire(L: Layer, cx: number, top: number, bottom: number, w: number, pal: readonly string[], seed: number) {
  L.paint(cx - w * 1.7, cx + w * 1.7, top, bottom, (x, y) => {
    const t = (y - top) / (bottom - top);
    const cap = Math.min(1, t / 0.08);
    const half = w * (0.62 + 0.38 * t) * Math.sqrt(1 - (1 - cap) * (1 - cap)) + (noise(y * 0.15, seed * 3.7, seed) - 0.5) * w * 0.4;
    const dx = x - cx;
    if (half <= 0 || Math.abs(dx) > half) return null;
    const u = (dx + half) / (2 * half);
    const crack = fbm(x * 0.45, y * 0.07, seed) - 0.5;
    return ramp(pal, 0.15 + u * 0.7 + crack * 0.55 - t * 0.12, x, y);
  });
}

/** Rock with boulders, lit from the upper right, inside whatever shape `inside` describes. */
function rockFill(L: Layer, xa: number, xb: number, ya: number, yb: number, inside: (x: number, y: number) => boolean, pal: readonly string[], seed: number, bias: (x: number, y: number) => number) {
  L.paint(xa, xb, ya, yb, (x, y) => {
    if (!inside(x, y)) return null;
    const b = boulder(x, y, 9, seed, 0.7, -0.7, 1.5);
    if (b.crevice) return pal[1];
    return ramp(pal, 0.2 + bias(x, y) + b.lit * 0.9 + (fbm(x * 0.3, y * 0.3, seed + 1) - 0.5) * 0.25, x, y);
  });
}

function streaks(L: Layer, rows: [number, number, number][], color: string, thick: number) {
  for (const [y0, xa, xb] of rows)
    for (let r = 0; r < thick; r++)
      for (let x = Math.round(xa); x <= xb; x++) {
        const edge = Math.min(x - xa, xb - x);
        if (edge > 6 || hash(x, y0 + r, 3) < edge / 7) L.set(x, y0 + r, color);
      }
}

export function paintWorld(pal: Palette): Painted {
  const tmp = new Layer(DW, DH, 0);
  const obj = makeObj(tmp, pal);
  const layer = () => new Layer(DW, DH, 0);
  const glows: Glow[] = [];
  const sun = pal.sun;

  /* ---------------- sky: gradient, sun or moon, stars ---------------- */
  const sky = layer();
  sky.paint(sky.x0, sky.x1, 0, DH - 1, (x, y) => ramp(pal.sky, Math.min(1, y / HORIZON), x, y));
  if (sun.kind !== "none") {
    const R = sun.r * sun.haloReach;
    sky.paint(sun.x - R, sun.x + R, sun.y - R, sun.y + R, (x, y) => {
      const d = Math.hypot(x - sun.x, y - sun.y);
      if (d <= sun.r && sun.kind !== "glow") return null;
      const g = 1 - (d - Math.min(d, sun.r)) / (R - sun.r);
      return g > 0 && g * sun.haloStrength > bayer(x, y) ? sun.halo : null;
    });
    if (sun.kind === "glow") {
      // The sun is still below the horizon: a dithered glow rising from it.
      sky.paint(sun.x - sun.r * 1.6, sun.x + sun.r * 1.6, sun.y - sun.r * 1.6, sun.y + sun.r, (x, y) => {
        const d = Math.hypot(x - sun.x, (y - sun.y) * 1.3);
        return d < sun.r * 1.6 && (1 - d / (sun.r * 1.6)) * 0.9 > bayer(x, y) ? sun.core[2] : null;
      });
    } else {
      sky.paint(sun.x - sun.r, sun.x + sun.r, sun.y - sun.r, sun.y + sun.r, (x, y) => {
        const d = Math.hypot(x - sun.x, y - sun.y);
        return d <= sun.r ? ramp(sun.core, 1.1 - (d / sun.r) * 0.8, x, y) : null;
      });
    }
    if (sun.kind === "moon") {
      for (const [dx, dy, r] of [[-3, -3, 2.4], [3, 1, 3], [-1, 5, 1.8], [4, -4, 1.5]] as const)
        sky.paint(sun.x + dx - r, sun.x + dx + r, sun.y + dy - r, sun.y + dy + r, (x, y) => (Math.hypot(x - sun.x - dx, y - sun.y - dy) <= r && Math.hypot(x - sun.x, y - sun.y) < sun.r - 1 ? sun.core[0] : null));
    }
  }
  const stars: Star[] = [];
  const starCount = Math.round(120 * pal.stars);
  for (let i = 0; i < starCount; i++) {
    const x = Math.round(hash(i, 1, 7) * DW);
    const y = Math.round(hash(i, 2, 7) * (HORIZON - 16));
    if (Math.hypot(x - sun.x, y - sun.y) < sun.r * 2.4) continue;
    const big = i % 7 === 0;
    sky.set(x, y, big ? "#ffffff" : hash(i, 3, 7) > 0.5 ? "#d4dcff" : "#a8b4ee");
    if (big) {
      sky.set(x - 1, y, "#8a98e8");
      sky.set(x + 1, y, "#8a98e8");
      sky.set(x, y - 1, "#8a98e8");
      sky.set(x, y + 1, "#8a98e8");
      stars.push({ x, y, big });
    }
  }

  /* ---------------- clouds: big cumulus and thin streaks, each drifting at its own pace ---------------- */
  const cloudsNear = layer();
  const cloudsFar = layer();
  const near: [number, number, [number, number, number][]][] = [
    [1, 44, [[340, 30, 12], [356, 24, 14], [374, 28, 13], [392, 22, 15], [410, 30, 12], [426, 34, 9]]],
    [0.5, 54, [[196, 44, 8], [208, 39, 10], [222, 42, 9], [234, 46, 6]]],
    [0.8, 120, [[326, 112, 6], [337, 108, 8], [350, 111, 6]]],
    [0.9, 96, [[168, 88, 6], [178, 84, 8], [190, 88, 6]]],
  ];
  near.forEach(([need, base, puffs], i) => {
    if (pal.clouds < need) return;
    for (const off of [-DW, 0, DW]) cloud(cloudsNear, tmp, puffs.map(([x, y, r]) => [x + off, y, r] as [number, number, number]), base, pal.cloud, 31 + i);
  });
  for (const off of [-DW, 0, DW]) {
    streaks(cloudsFar, [[20, 230 + off, 300 + off], [28, 300 + off, 346 + off], [38, 392 + off, 470 + off], [46, 206 + off, 262 + off], [58, 420 + off, 520 + off], [72, 330 + off, 392 + off], [84, 120 + off, 180 + off]], pal.cloud.mid, 1);
    streaks(cloudsFar, [[24, 250 + off, 290 + off], [42, 400 + off, 450 + off], [64, 435 + off, 500 + off]], pal.cloud.lo, 1);
  }

  /* ---------------- backdrop: far mountains, sea, spires ---------------- */
  const backdrop = layer();
  for (const [x0, seed, lift] of [[250, 3, 0], [120, 8, 8]] as const) {
    // The hills part where the sun or moon stands, so it can be seen low over the water.
    const gap = (x: number) => 1 - 0.85 * Math.exp(-(((x - sun.x) / 40) ** 2));
    const ridge = (x: number) => HORIZON - (5 + lift + 22 * fbm(x * 0.022, seed, seed, 3)) * smooth(clamp01((x - x0) / 70)) * gap(x);
    backdrop.paint(x0, backdrop.x1, 70, HORIZON + 2, (x, y) => {
      const r = ridge(x);
      if (y < r) return null;
      const t = 0.3 + clamp01((y - r) / (HORIZON + 2 - r)) * 0.7 + (noise(x * 0.1, y * 0.3, seed) - 0.5) * 0.15;
      return ramp(pal.rockFar, t, x, y);
    });
  }
  const reflectX = sun.x;
  backdrop.paint(backdrop.x0, backdrop.x1, HORIZON, DH - 1, (x, y) => {
    const t = (y - HORIZON) / (DH - HORIZON);
    let v = 0.88 - t * 0.6 + (noise(x * 0.04, y * 0.45, 3) - 0.5) * 0.22;
    if (y % 3 === 0 && hash(Math.floor(x / 5), y, 6) > 0.78) v += 0.22;
    if (sun.kind !== "none") {
      const w = 3 + t * 14;
      const dx = Math.abs(x - reflectX);
      if (dx < w) {
        const q = 1 - dx / w;
        if (y % 2 === 0 && hash(Math.floor(x / 2), y, 4) < q * 0.9) return pal.glint;
        v += q * 0.15;
      }
    }
    return ramp(pal.sea, v, x, y);
  });

  // Spires standing in the haze, with trees on top, and a little temple on the tallest.
  const spires: [number, number, number, number, number][] = [
    [262, 66, 133, 7, 1],
    [290, 56, 136, 12, 2],
    [318, 96, 134, 8.5, 3],
    [341, 118, 133, 6, 4],
  ];
  for (const [cx, top, bottom, w, s] of spires) obj(backdrop, (L) => spire(L, cx, top, bottom, w, pal.rockMid, s * 13), mix(pal.line, pal.sky[9], 0.25), pal.rim);
  for (const [cx, top, bottom, w, s] of spires) {
    foliage(backdrop, cx, top + 3, w * 0.95, 3.5, pal.foliage, s);
    const r = seeded(s * 7);
    for (let i = 0; i < 3; i++) {
      const y = top + 14 + r() * (bottom - top - 26);
      const side = r() < 0.5 ? -1 : 1;
      foliage(backdrop, cx + side * w * 0.8, y, w * 0.5, 2.6, r() < 0.2 ? pal.blossom : pal.foliage, s * 10 + i);
    }
  }
  obj(backdrop, (L) => glows.push(...tower(L, 290, 58, 14, 2, pal)));

  /* ---------------- mist drifting between the spires ---------------- */
  const mistMid = layer();
  [[266, 152, 40, 9, 1], [320, 130, 36, 7, 2], [236, 128, 28, 7, 3], [196, 168, 44, 11, 4], [372, 150, 30, 8, 5]].forEach(([x, y, rx, ry, s]) => mistBank(mistMid, x, y, rx, ry, pal.mist, s, DW));

  /* ---------------- rocks standing in the sea ---------------- */
  const rocks = layer();
  const stack = (cx: number, top: number, bottom: number, w: number, seed: number, moss: boolean) => {
    obj(rocks, (L) => {
      L.paint(cx - w * 1.6, cx + w * 1.6, top, bottom, (x, y) => {
        const t = (y - top) / (bottom - top);
        const cap = Math.min(1, t / 0.12);
        const half = w * (0.55 + 0.5 * t) * Math.sqrt(1 - (1 - cap) * (1 - cap)) + (noise(y * 0.2, seed, seed) - 0.5) * w * 0.35;
        const dx = x - cx;
        if (half <= 0 || Math.abs(dx) > half) return null;
        const b = boulder(x, y, 6, seed, 0.7, -0.7, 1.6);
        if (b.crevice) return pal.rock[1];
        return ramp(pal.rock, 0.18 + ((dx + half) / (2 * half)) * 0.45 + b.lit * 0.8 + (fbm(x * 0.35, y * 0.25, seed) - 0.5) * 0.25, x, y);
      });
    });
    if (moss) {
      foliage(rocks, cx, top + 2, w * 0.85, 3.4, pal.foliage, seed + 4);
      foliage(rocks, cx - w * 0.5, top + (bottom - top) * 0.35, w * 0.4, 2.4, pal.foliage, seed + 5);
    }
  };
  stack(335, 124, 160, 12, 11, true);
  stack(296, 212, 268, 15, 12, true);
  stack(331, 230, 268, 8.5, 13, true);
  stack(392, 214, 236, 6.5, 14, false);
  stack(372, 168, 184, 5, 15, false);

  /* ---------------- the big cliffs, the huts, the trees and the lanterns ---------------- */
  const cliffs = layer();
  const falls: Fall[] = [];
  const fallCols: [string, string, string, string, string] = [mix(pal.sea[6], "#ffffff", 0.75), mix(pal.sea[6], "#ffffff", 0.35), pal.sea[5], pal.sea[4], pal.sea[2]];

  // Left cliff rock.
  obj(cliffs, (L) =>
    rockFill(
      L, L.x0, 264, 0, DH - 1,
      (x, y) => x <= leftCliffEdge(y) + (noise(y * 0.08, 3, 22) - 0.5) * 5 && y >= leftCliffTop(x) + (noise(x * 0.06, 0, 21) - 0.5) * 5,
      pal.rock, 23, (x, y) => clamp01((x - 105) / 150) * 0.38 + (leftCliffEdge(y) - x < 4 ? 0.16 : 0),
    ),
  );

  // The village and the pavilion on the cliff's top slope and face.
  const r1 = seeded(77);
  for (let x = 174; x < 250; x += 8 + Math.floor(r1() * 4)) {
    const top = leftCliffTop(x) + 5;
    const w = 6 + Math.floor(r1() * 4);
    const h = 5 + Math.floor(r1() * 4);
    glows.push(...hut(cliffs, x, Math.round(top + h + 2), w, h, pal, x));
  }
  obj(cliffs, (L) => glows.push(...tower(L, 232, 132, 28, 3, pal)));
  glows.push(...hut(cliffs, 206, 126, 13, 10, pal, 5));
  for (let i = 0; i < 40; i++) {
    const x = 172 + hash(i, 1, 40) * 80, y = leftCliffTop(x) + 4 + hash(i, 2, 40) * 34;
    if (x < leftCliffEdge(y) - 3) cliffs.set(Math.round(x), Math.round(y), hash(i, 3, 40) > 0.5 ? "#ffcf7a" : "#ff9a3a");
  }

  // Trees along the top, ivy down the face, blossom on the ledges.
  obj(cliffs, (L) => shrubs(L, 100, 252, leftCliffTop, 16, 8, pal.foliage, 41));
  const ledges = seeded(61);
  for (let i = 0; i < 30; i++) {
    const y = 105 + ledges() * 160;
    const x = 40 + ledges() * (leftCliffEdge(y) - 46);
    const pink = ledges() < 0.3;
    foliage(cliffs, x, y, 3 + ledges() * 4, 2 + ledges() * 2.5, pink ? pal.blossom : pal.foliage, 62 + i);
  }
  for (let y = 120; y < 262; y += 11) foliage(cliffs, leftCliffEdge(y) - 3 + ledges() * 3, y, 3 + ledges() * 2, 3, ledges() < 0.2 ? pal.blossom : pal.foliage, 90 + y);

  // The lower-left slope, thick with leaves and pink blossom, with the pavilion above it.
  obj(cliffs, (L) => {
    const rr = seeded(5);
    for (let gy = 150; gy < DH + 8; gy += 9)
      for (let gx = -8; gx < 112; gx += 12) {
        if (gy < 158 && gx > 60) continue;
        foliage(L, gx + rr() * 8, gy + rr() * 6, 8 + rr() * 5, 6 + rr() * 3.5, pal.foliage, Math.round(gx * 3 + gy));
      }
  });
  for (const [x, y, rx, ry, s] of [[78, 148, 12, 8, 1], [112, 160, 11, 7, 2], [20, 214, 11, 8, 3], [52, 244, 10, 8, 4], [96, 190, 9, 6, 5], [8, 176, 9, 7, 6]] as const)
    obj(cliffs, (L) => foliage(L, x, y, rx, ry, pal.blossom, 120 + s), pal.line, pal.blossom[4]);
  for (const [x, y, rx, ry, s] of [[60, 140, 8, 5, 1], [96, 150, 7, 5, 2], [128, 170, 7, 5, 3]] as const) foliage(cliffs, x, y, rx, ry, pal.blossom, 150 + s);

  // The pavilion on the left edge, with its hanging lantern.
  obj(cliffs, (L) => glows.push(...hut(L, -6, 156, 50, 34, pal, 3)));
  cliffs.rect(38, 38, 112, 120, pal.wood[0]);
  glows.push(lantern(cliffs, 38, 121, pal));

  // The old tree at the top left: a canopy, a glowing branch, fairy lights and two hanging lanterns.
  obj(cliffs, (L) => {
    const rr = seeded(9);
    for (let gy = -4; gy < 78; gy += 8)
      for (let gx = -8; gx < 118; gx += 10) {
        const lowEdge = 70 - Math.max(0, gx - 60) * 0.7 + (noise(gx * 0.1, 2, 4) - 0.5) * 18;
        if (gy > lowEdge) continue;
        foliage(L, gx + rr() * 7, gy + rr() * 5, 7 + rr() * 5, 6 + rr() * 3.5, pal.foliage, Math.round(gx * 5 + gy));
      }
  });
  const branch: [number, number][] = [[-4, 90], [6, 66], [20, 46], [38, 32], [58, 26], [80, 28], [100, 36]];
  for (let i = 0; i < branch.length - 1; i++) {
    const [xa, ya] = branch[i], [xb, yb] = branch[i + 1];
    const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya));
    for (let k = 0; k <= n; k++) {
      const x = xa + ((xb - xa) * k) / n, y = ya + ((yb - ya) * k) / n;
      cliffs.rect(x, x + 1, y, y + 2, pal.wood[1]);
      cliffs.set(x + 1, y - 1, mix(pal.wood[4], "#ffb040", 0.5 + 0.4 * pal.glow));
      cliffs.set(x, y - 1, pal.wood[3]);
    }
  }
  for (let i = 0; i < 26; i++) {
    const t = hash(i, 1, 13), j = Math.min(branch.length - 2, Math.floor(t * (branch.length - 1)));
    const [xa, ya] = branch[j], [xb, yb] = branch[j + 1];
    const f = t * (branch.length - 1) - j;
    cliffs.set(Math.round(xa + (xb - xa) * f + (hash(i, 2, 13) - 0.5) * 16), Math.round(ya + (yb - ya) * f + (hash(i, 3, 13) - 0.2) * 16), "#ffe08a");
  }
  for (const [lx, ly, big] of [[36, 36, 0], [72, 48, 1]] as const) {
    cliffs.rect(lx, lx, ly - 8, ly, pal.wood[0]);
    glows.push(lantern(cliffs, lx, ly + 1, pal, big));
  }

  // Waterfalls down the left terraces, with a still pool below each.
  falls.push(new Fall(22, 170, 218, 5, fallCols, 1), new Fall(65, 184, 222, 4, fallCols, 2));
  for (const [x, y, w] of [[22, 218, 12], [65, 222, 10]] as const) cliffs.paint(x - w / 2, x + w / 2, y, y + 4, (px, py) => ramp(pal.sea, 0.7 - (py - y) * 0.08, px, py));
  // A cascade on the cliff's right edge and one off the spire in the middle.
  falls.push(new Fall(247, 84, 120, 5, fallCols, 3), new Fall(281, 110, 132, 4, fallCols, 4));

  // The cliff on the right: a tall rock with the pagoda on top, the blossom tree, a hut and a lantern post.
  const spireLeft = (y: number) => 432 - clamp01((y - 83) / 95) * 13;
  const topR = (x: number) => (x < 425 ? 125 : x < 462 ? 83 : 36);
  obj(cliffs, (L) =>
    rockFill(
      L, 380, L.x1, 30, DH - 1,
      (x, y) => (y < 178 ? y >= topR(x) + (noise(x * 0.07, 0, 31) - 0.5) * 4 && x >= spireLeft(y) + (noise(y * 0.07, 5, 32) - 0.5) * 4 : x >= rightCliffEdge(y) + (noise(y * 0.07, 5, 32) - 0.5) * 4) && y >= 36,
      pal.rock, 33, (x, y) => 0.15 + (x - (y < 178 ? spireLeft(y) : rightCliffEdge(y)) < 4 ? 0.15 : 0),
    ),
  );
  obj(cliffs, (L) => glows.push(...tower(L, 442, 85, 30, 3, pal)));
  // Greenery on the right cliff and the bridge landing.
  obj(cliffs, (L) => shrubs(L, 396, 436, () => 181, 5, 6, pal.foliage, 51));
  obj(cliffs, (L) => shrubs(L, 436, 484, () => 85, 5, 5, pal.foliage, 52));
  const r2 = seeded(81);
  for (let i = 0; i < 18; i++) {
    const y = 120 + r2() * 145;
    const x = (y < 178 ? spireLeft(y) : rightCliffEdge(y)) + 2 + r2() * 28;
    foliage(cliffs, x, y, 3 + r2() * 4, 2 + r2() * 2.4, r2() < 0.25 ? pal.blossom : pal.foliage, 82 + i);
  }
  for (let y = 190; y < 265; y += 11) foliage(cliffs, rightCliffEdge(y) + 1, y, 3.5, 3, pal.foliage, 160 + y);
  // The hut at the right edge, and the lantern post beside it.
  obj(cliffs, (L) => glows.push(...hut(L, 449, 174, 34, 36, pal, 7)));
  cliffs.rect(425, 426, 146, 174, pal.wood[1]);
  cliffs.rect(425, 436, 146, 147, pal.wood[1]);
  cliffs.rect(436, 436, 147, 151, pal.wood[0]);
  glows.push(lantern(cliffs, 436, 152, pal));
  // The blossom tree on its ledge.
  const trunk: [number, number][] = [[452, 126], [448, 112], [440, 100], [430, 92]];
  for (let i = 0; i < trunk.length - 1; i++) {
    const [xa, ya] = trunk[i], [xb, yb] = trunk[i + 1];
    const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya));
    for (let k = 0; k <= n; k++) cliffs.rect(xa + ((xb - xa) * k) / n, ya + ((yb - ya) * k) / n, xa + ((xb - xa) * k) / n + 2, ya + ((yb - ya) * k) / n + 1, pal.wood[1]);
  }
  obj(
    cliffs,
    (L) => {
      const rr = seeded(14);
      for (let gy = 70; gy < 118; gy += 7)
        for (let gx = 414; gx < 490; gx += 9) {
          const dx = (gx - 452) / 42, dy = (gy - 96) / 26;
          if (dx * dx + dy * dy > 1.1 + (rr() - 0.5) * 0.4) continue;
          foliage(L, gx + rr() * 6, gy + rr() * 4, 6 + rr() * 4, 5 + rr() * 3, pal.blossom, Math.round(gx + gy));
        }
    },
    pal.line,
    pal.blossom[4],
  );

  /* ---------------- the bridge ---------------- */
  const bridge = layer();
  const rope = pal.wood[0];
  for (let x = BRIDGE.x0; x <= BRIDGE.x1; x++) {
    const d = Math.round(deckY(x));
    const plank = Math.floor((x - BRIDGE.x0) / 3) % 2;
    bridge.set(x, d, pal.wood[4]);
    bridge.set(x, d + 1, plank ? pal.wood[3] : pal.wood[2]);
    bridge.set(x, d + 2, plank ? pal.wood[2] : pal.wood[1]);
    bridge.set(x, d + 3, pal.wood[0]);
    bridge.set(x, Math.round(railY(x)), rope);
    bridge.set(x, Math.round(railY(x)) - 1, pal.wood[2]);
    bridge.set(x, d + 6 + Math.round(2 * Math.sin(((x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)) * Math.PI)), rope);
    if ((x - BRIDGE.x0) % 6 === 0) bridge.rect(x, x, Math.round(railY(x)) + 1, d - 1, rope);
    if ((x - BRIDGE.x0) % 12 === 3) bridge.rect(x, x, d + 4, d + 6, rope);
  }
  for (const px of POSTS) {
    const d = Math.round(deckY(px));
    const top = Math.round(railY(px)) - 6;
    bridge.rect(px - 1, px + 1, top, d + 4, pal.wood[1]);
    bridge.rect(px + 1, px + 1, top, d + 4, pal.wood[0]);
    bridge.rect(px - 2, px + 2, top, top, pal.wood[3]);
    bridge.rect(px - 2, px + 2, top - 1, top - 1, pal.wood[4]);
    glows.push(lantern(bridge, px + (px > 300 ? -4 : 4), top + 2, pal));
    bridge.rect(px + (px > 300 ? -4 : 4), px + (px > 300 ? -4 : 4), top, top + 1, rope);
  }
  glows.push(lantern(bridge, 252, 176, pal));
  bridge.rect(252, 252, 170, 175, rope);

  /* ---------------- foreground: stone and barrel, leaves and blossom ---------------- */
  const fg = layer();
  obj(fg, (L) => {
    L.paint(-8, 48, 238, DH, (x, y) => {
      const b = boulder(x, y, 7, 44, 0.7, -0.7, 0.8);
      return b.crevice ? pal.rock[0] : ramp(pal.rock, 0.3 + b.lit * 0.7, x, y);
    });
  });
  obj(fg, (L) => {
    L.paint(16, 36, 232, 252, (x, y) => {
      const rr = (x - 26) / 10, c = Math.abs(rr);
      return c > 1 || (y - 242) * (y - 242) > 100 * (1 - c * c * 0.15) ? null : ramp(pal.wood, 0.55 - rr * 0.25 + (y === 237 || y === 247 ? -0.3 : 0), x, y);
    });
  });
  obj(fg, (L) => {
    const rr = seeded(18);
    for (let i = 0; i < 9; i++) foliage(L, -4 + i * 8 + rr() * 6, DH - 2 - rr() * 14, 8 + rr() * 5, 5 + rr() * 3, i % 3 === 0 ? pal.blossom : pal.foliage, 170 + i);
    for (let i = 0; i < 6; i++) foliage(L, 448 + i * 9 + rr() * 6, DH - rr() * 10, 8 + rr() * 5, 5 + rr() * 3, pal.foliage, 190 + i);
  });

  const mistLow = layer();
  [[96, 232, 40, 10, 11], [150, 256, 36, 8, 12], [286, 164, 30, 7, 13], [346, 244, 44, 8, 14], [430, 214, 34, 8, 15]].forEach(([x, y, rx, ry, s]) => mistBank(mistLow, x, y, rx, ry, pal.mist, s, DW));

  return {
    pal,
    sky: sky.done(),
    cloudsFar: cloudsFar.done(),
    cloudsNear: cloudsNear.done(),
    backdrop: backdrop.done(),
    mistMid: mistMid.done(),
    rocks: rocks.done(),
    cliffs: cliffs.done(),
    bridge: bridge.done(),
    fg: fg.done(),
    mistLow: mistLow.done(),
    falls,
    glows,
    stars,
  };
}

