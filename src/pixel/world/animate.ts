import { PAD, flock, hash, sprite } from "../engine";
import { BRIDGE, DH, DW, HORIZON, deckY } from "./geometry";
import { mix } from "./palettes";
import type { Painted } from "./paint";

/*
 * Everything that moves. Each thing's position is a plain function of the frame number `f`, never stored state, so
 * every canvas showing the valley (the hero, the bands, the footer) shows the same moment, and nothing needs cleaning up.
 * Nothing here reads the pointer: the scenery moves by itself and ignores the mouse.
 */

const FISH = ["..bbb.", "tbbbbe", "..bbb."];

interface Swimmer { cx: number; cy: number; rx: number; ry: number; speed: number; phase: number; body: string; belly: string }
const SWIMMERS: Swimmer[] = [
  { cx: 276, cy: 244, rx: 12, ry: 12, speed: 0.016, phase: 0, body: "#ff8a3a", belly: "#ffd0a0" },
  { cx: 348, cy: 252, rx: 24, ry: 11, speed: 0.012, phase: 2, body: "#ffe9d0", belly: "#ffffff" },
  { cx: 308, cy: 196, rx: 16, ry: 10, speed: 0.014, phase: 4, body: "#ff6a4a", belly: "#ffc0a0" },
  { cx: 366, cy: 214, rx: 14, ry: 12, speed: 0.018, phase: 1, body: "#2fd0c0", belly: "#b8fff0" },
  { cx: 340, cy: 178, rx: 18, ry: 8, speed: 0.011, phase: 3, body: "#ffb84a", belly: "#fff0b8" },
  { cx: 290, cy: 170, rx: 10, ry: 8, speed: 0.015, phase: 5, body: "#ff8a3a", belly: "#ffd0a0" },
];

interface Leaper { x: number; y: number; dir: 1 | -1; every: number; offset: number }
const LEAPERS: Leaper[] = [
  { x: 346, y: 240, dir: -1, every: 250, offset: 20 },
  { x: 312, y: 192, dir: 1, every: 310, offset: 150 },
  { x: 372, y: 178, dir: -1, every: 370, offset: 260 },
];

function fish(ctx: CanvasRenderingContext2D, x: number, y: number, right: boolean, f: number, body: string, belly: string) {
  sprite(ctx, FISH, { b: body, e: "#1a1a40", t: body }, x, y, 1, !right);
  ctx.fillStyle = belly;
  ctx.fillRect(Math.round(x) + (right ? 3 : 2), Math.round(y) + 2, 2, 1);
  // The tail flicks.
  ctx.fillStyle = body;
  const up = (f >> 2) % 2;
  ctx.fillRect(Math.round(x) + (right ? -1 : 6), Math.round(y) + (up ? 0 : 2), 1, 1);
}

function swim(ctx: CanvasRenderingContext2D, f: number, night: number) {
  ctx.globalAlpha = 0.9 - night * 0.35;
  for (const s of SWIMMERS) {
    const a = f * s.speed + s.phase;
    const x = s.cx + Math.cos(a) * s.rx;
    const y = s.cy + Math.sin(a) * s.ry * 0.5;
    fish(ctx, x - 3, y - 1, -Math.sin(a) * s.rx * s.speed > 0, f, s.body, s.belly);
  }
  ctx.globalAlpha = 1;
}

function leap(ctx: CanvasRenderingContext2D, f: number, glint: string) {
  for (const l of LEAPERS) {
    const c = (f + l.offset) % l.every;
    if (c >= 26) continue;
    const t = c / 26;
    const x = l.x + l.dir * t * 15;
    const y = l.y - Math.sin(Math.PI * t) * 13;
    fish(ctx, x - 3, y - 1, l.dir > 0, f, "#ff8a3a", "#ffe0b8");
    // A ring of spray where it leaves and where it lands.
    if (t < 0.22 || t > 0.8) {
      const sx = t < 0.5 ? l.x : l.x + l.dir * 15;
      ctx.fillStyle = glint;
      for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(sx + (hash(i, c, 1) - 0.5) * 9), Math.round(l.y - hash(i, c, 2) * 4), 1, 1);
    }
  }
}

/* ---------------- the warrior ---------------- */

const RUN_FRAMES = 118;
const REST_FRAMES = 26;
const PATH = { a: BRIDGE.x0 + 8, b: BRIDGE.x1 - 8 };

function seg(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, c: string, t = 2) {
  ctx.fillStyle = c;
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), t, t);
}

/** The warrior's position and state at frame f: running across, pausing, turning, running back. */
export function warriorAt(f: number) {
  const cycle = 2 * (RUN_FRAMES + REST_FRAMES);
  const c = f % cycle;
  if (c < RUN_FRAMES) return { x: PATH.a + ((PATH.b - PATH.a) * c) / RUN_FRAMES, dir: 1 as const, running: true };
  if (c < RUN_FRAMES + REST_FRAMES) return { x: PATH.b, dir: 1 as const, running: false };
  if (c < 2 * RUN_FRAMES + REST_FRAMES) return { x: PATH.b - ((PATH.b - PATH.a) * (c - RUN_FRAMES - REST_FRAMES)) / RUN_FRAMES, dir: -1 as const, running: true };
  return { x: PATH.a, dir: -1 as const, running: false };
}

function warrior(ctx: CanvasRenderingContext2D, f: number, dusk: number) {
  const w = warriorAt(f);
  const dir = w.dir;
  const x = w.x;
  const feet = deckY(x) - 0.5;
  const dim = (c: string) => mix(c, "#0a0a30", dusk * 0.4);
  const cloth = dim("#34347c"), legC = dim("#1e1e50"), dark = dim("#14122e"), skin = dim("#f0b890"), red = dim("#e8384c"), redD = dim("#b02240"), steel = dim("#cfd0ea");

  const phi = w.running ? f * ((2 * Math.PI) / 8) : 0;
  const bob = w.running ? -Math.abs(Math.cos(phi)) * 1.3 : Math.sin(f / 18) * 0.4;
  const hipX = x, hipY = feet - 9.5 + bob;
  const lean = w.running ? 0.32 : 0.04;
  const neckX = hipX + Math.sin(lean) * 8 * dir, neckY = hipY - Math.cos(lean) * 8;

  const leg = (i: number, col: string) => {
    const a = phi + i * Math.PI;
    const thigh = w.running ? Math.sin(a) * 0.95 : (i ? 0.1 : -0.1);
    const flex = w.running ? Math.max(0, Math.cos(a)) * 1.3 : 0;
    const kx = hipX + dir * Math.sin(thigh) * 5, ky = hipY + Math.cos(thigh) * 5;
    const shin = thigh - flex;
    const fx = kx + dir * Math.sin(shin) * 5, fy = Math.min(feet, ky + Math.cos(shin) * 5);
    seg(ctx, hipX, hipY, kx, ky, col, 2);
    seg(ctx, kx, ky, fx, fy, col, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(Math.round(fx + (dir > 0 ? 0 : -1)), Math.round(fy), 3, 1);
  };
  const arm = (i: number, col: string) => {
    const a = phi + i * Math.PI;
    const swing = w.running ? -Math.sin(a) * 0.95 : 0.1;
    const sx = neckX - dir * 0.5, sy = neckY + 1.5;
    const ex = sx + dir * Math.sin(swing) * 3.5, ey = sy + Math.cos(swing) * 3.5;
    const fa = swing + (w.running ? 1.1 : 0.2);
    seg(ctx, sx, sy, ex, ey, col, 2);
    seg(ctx, ex, ey, ex + dir * Math.sin(fa) * 3.5, ey + Math.cos(fa) * 3.5, skin, 1);
  };

  arm(1, mix(cloth, "#000000", 0.25));
  leg(1, mix(legC, "#000000", 0.2));
  // The sword on the back.
  seg(ctx, neckX - dir * 1, neckY + 6, neckX - dir * 6, neckY - 3, steel, 1);
  seg(ctx, neckX - dir * 1, neckY + 6, neckX, neckY + 7, dark, 1);
  // The torso.
  seg(ctx, hipX, hipY, neckX, neckY, cloth, 4);
  seg(ctx, hipX, hipY - 1, hipX + dir * 1, hipY - 1, dark, 4); // belt
  leg(0, legC);
  // The head: hair and hat, a face, a headband.
  const hx = neckX + dir * 1, hy = neckY - 4;
  ctx.fillStyle = dark;
  ctx.fillRect(Math.round(hx - 3), Math.round(hy - 2), 6, 3);
  ctx.fillRect(Math.round(hx - 3 + (dir > 0 ? 0 : 1)), Math.round(hy), 3, 3);
  ctx.fillStyle = skin;
  ctx.fillRect(Math.round(hx + (dir > 0 ? 0 : -3)), Math.round(hy + 1), 3, 3);
  ctx.fillStyle = dark;
  ctx.fillRect(Math.round(hx + (dir > 0 ? 2 : -3)), Math.round(hy + 2), 1, 1);
  ctx.fillStyle = red;
  ctx.fillRect(Math.round(hx - 3), Math.round(hy), 6, 1);
  // The scarf streams out behind.
  const wave = (k: number) => Math.sin(f * 0.55 + k) * (w.running ? 1.6 : 0.8);
  let px = neckX - dir * 0.5, py = neckY + 0.5;
  for (let k = 1; k <= 4; k++) {
    const nx = px - dir * (w.running ? 3.2 : 1.6), ny = py + wave(k) + (w.running ? 0.2 : 0.9);
    seg(ctx, px, py, nx, ny, k % 2 ? red : redD, 2);
    px = nx;
    py = ny;
  }
  arm(0, cloth);
}

/* ---------------- the frame ---------------- */

export function drawFrame(ctx: CanvasRenderingContext2D, w: Painted, f: number) {
  const { pal } = w;
  const night = pal.glow;
  ctx.imageSmoothingEnabled = false;
  const L = (c: HTMLCanvasElement, dx = 0) => ctx.drawImage(c, -PAD + dx, 0);
  const drift = (c: HTMLCanvasElement, speed: number) => {
    const d = (f * speed) % DW;
    L(c, -d);
    L(c, DW - d);
  };

  L(w.sky);
  // Stars twinkle: now and then a bright one dims for a moment.
  if (pal.stars > 0.3)
    w.stars.forEach((s, i) => {
      if (hash(i, f >> 3, 2) > 0.68) {
        ctx.fillStyle = pal.sky[Math.min(pal.sky.length - 1, Math.floor(s.y / HORIZON * pal.sky.length))];
        ctx.fillRect(s.x - 1, s.y - 1, 3, 3);
        ctx.fillStyle = "#8a98e8";
        ctx.fillRect(s.x, s.y, 1, 1);
      }
    });
  drift(w.cloudsFar, 0.035);
  drift(w.cloudsNear, 0.07);

  L(w.backdrop);

  // The water: highlights slide across it, and the sun or moon glitters on it.
  ctx.fillStyle = pal.sea[5];
  for (let i = 0; i < 30; i++) {
    const x = (hash(i, 1, 77) * DW - f * (0.1 + hash(i, 2, 77) * 0.18) + DW * 4) % DW;
    const y = HORIZON + 6 + hash(i, 3, 77) * (DH - HORIZON - 12);
    ctx.fillRect(Math.round(x), Math.round(y), 3 + Math.floor(hash(i, 4, 77) * 4), 1);
  }
  ctx.fillStyle = pal.glint;
  const t = f >> 2;
  for (let i = 0; i < 70; i++) {
    const y = HORIZON + 2 + hash(i, t, 4) * (DH - HORIZON - 8);
    const q = (y - HORIZON) / (DH - HORIZON);
    const inColumn = i % 2 === 0 && pal.sun.kind !== "none";
    const x = inColumn ? pal.sun.x + (hash(i, t, 3) - 0.5) * (6 + q * 28) : 262 + hash(i, t, 5) * 130;
    if (hash(i, t, 6) > 0.55) ctx.fillRect(Math.round(x), Math.round(y), 2, 1);
  }

  if (pal.bird) {
    flock(ctx, f, DW, 44, 1, pal.bird, 1.05, 0, 3);
    flock(ctx, f, DW, 86, 1, pal.bird, 0.8, DW * 0.55, 4);
  }

  drift(w.mistMid, 0.06);
  swim(ctx, f, night);
  L(w.rocks);
  leap(ctx, f, pal.glint);
  // Ripples round the feet of the rocks in the water.
  ctx.fillStyle = pal.sea[6];
  for (const [rx, ry, rw] of [[296, 266, 34], [331, 266, 22], [335, 159, 28], [392, 235, 18]] as const)
    for (let i = 0; i < 6; i++) {
      const o = Math.floor(hash(i, f >> 3, 9) * rw);
      ctx.fillRect(Math.round(rx - rw / 2 + o), ry - (i % 2), 3, 1);
    }

  L(w.cliffs);
  for (const fall of w.falls) {
    fall.draw(ctx, f, 2);
    fall.foam(ctx, f, 5, pal.mist[2], pal.mist[1]);
  }
  L(w.bridge);
  warrior(ctx, f, night);

  // Lanterns and lit windows: the flame wavers, and at night each throws a little light.
  const glow = pal.glow;
  w.glows.forEach((g, i) => {
    if (g.kind === "lamp") {
      const fl = 0.7 + 0.3 * hash(i, f >> 2, 12);
      const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
      ctx.fillStyle = `rgba(255,176,64,${(glow * 0.22 * fl).toFixed(3)})`;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (Math.abs(dx) + Math.abs(dy) <= 4 && Math.abs(dx) + Math.abs(dy) > 1) ctx.fillRect(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), 1, 1);
      ctx.fillStyle = `rgba(255,236,160,${(0.35 + 0.4 * fl).toFixed(3)})`;
      ctx.fillRect(Math.round(cx - 0.5), Math.round(cy - 1), 1, 2);
    } else {
      if (hash(i, Math.floor((f + hash(i, 1, 5) * 60) / 60), 6) > 0.82) {
        ctx.fillStyle = "rgba(120,60,20,0.5)";
        ctx.fillRect(g.x, g.y, g.w, g.h);
      }
      ctx.fillStyle = `rgba(255,170,70,${(glow * 0.2).toFixed(3)})`;
      ctx.fillRect(g.x - 1, g.y - 1, g.w + 2, 1);
      ctx.fillRect(g.x - 1, g.y + g.h, g.w + 2, 1);
      ctx.fillRect(g.x - 1, g.y, 1, g.h);
      ctx.fillRect(g.x + g.w, g.y, 1, g.h);
    }
  });

  // Blossom drifting from the trees.
  for (let i = 0; i < 24; i++) {
    const p = (f * 0.0065 + i / 24) % 1;
    const x = 446 + hash(i, 1, 33) * 30 - p * 80 + Math.sin(p * 15 + i) * 4;
    const y = 104 + p * 150;
    ctx.fillStyle = i % 3 ? pal.blossom[3] : pal.blossom[4];
    ctx.fillRect(Math.round(x), Math.round(y), i % 4 === 0 ? 2 : 1, 1);
  }
  for (let i = 0; i < 12; i++) {
    const p = (f * 0.005 + i / 12) % 1;
    const x = 70 + hash(i, 2, 33) * 40 + p * 70 + Math.sin(p * 11 + i) * 3;
    const y = 148 + p * 100;
    ctx.fillStyle = i % 2 ? pal.blossom[3] : pal.blossom[2];
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  L(w.fg);
  drift(w.mistLow, 0.1);
}
