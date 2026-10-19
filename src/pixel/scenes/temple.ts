/**
 * Summer: a temple on a cliff above the clouds. Deep blue sky, towering cumulus, the sea on the horizon,
 * a long stair up the rock, a flag in the wind, and gulls.
 */
import { Particles, boulder, cloud, fbm, flock, foliage, hash, noise, ramp, seeded, shrubs } from "../engine";
import { frame, pagoda, put, type Scene, type SceneKind } from "./common";

const SKY = ["#1a5fd6", "#2470e2", "#2f86ee", "#45a0f6", "#62b6fa", "#86c8fb", "#acdafc", "#d2ecfe"];
const WHITE = { line: "#4f7fd0", shade: "#9cbcef", lo: "#c4d6f6", mid: "#e8efff", hi: "#ffffff" };
const BLUSH = { line: "#5f7fd0", shade: "#c8b8ee", lo: "#e6d2f6", mid: "#fbeefc", hi: "#ffffff" };
const STONE = ["#1f2f6a", "#2c4488", "#3f5ca6", "#5a78c0", "#7f9ad6", "#a9bde8", "#d6e0f4"];
const DARK = ["#0f2466", "#16337a", "#1f4a9c", "#2f63bf", "#4f82d8"];
const GREEN = ["#1f5a3a", "#2f7f4a", "#4fa05a", "#7fc06a", "#b5dd7a"];

export function temple(W: number, H: number, kind: SceneKind): Scene {
  const F = frame(W, H, 1.25, 0.6);
  const { X, Y, S, k } = F;
  const horizon = Y(0.7);

  const sky = F.layer();
  sky.paint(sky.x0, sky.x1, 0, H - 1, (x, y) => ramp(SKY, y / horizon, x, y));

  // The sea, with sunlight on it.
  const seaBot = Y(0.82);
  sky.paint(sky.x0, sky.x1, horizon, seaBot, (x, y) => {
    if (hash(Math.round(x / 4), y, 7) > 0.86 && y % 2 === 0) return "#e8f6ff";
    return ramp(["#7fc8f8", "#5fb4f2", "#3f9cea", "#2f86e0"], (y - horizon) / (seaBot - horizon) + (noise(x * 0.05, y * 0.4, 3) - 0.5) * 0.25, x, y);
  });

  /* Far clouds near the horizon, then towering ones on both sides */
  const clouds = F.layer();
  const C = (fx: number, fyBase: number, puffs: [number, number, number][], pal = WHITE) =>
    cloud(clouds, F.tmp, puffs.map(([dx, dy, r]) => [X(fx) + S(dx), Y(fyBase) + S(dy), S(r)]), Y(fyBase), pal, Math.round(fx * 97));
  C(0.42, 0.66, [[-12, -3, 5], [-3, -6, 7], [8, -4, 5]], BLUSH);
  C(0.78, 0.64, [[-14, -4, 6], [-2, -7, 8], [10, -5, 6], [20, -3, 4]], BLUSH);
  C(0.27, 0.58, [[-8, -3, 4], [0, -5, 5], [8, -3, 4]]);
  C(0.05, 0.62, [[-14, -10, 11], [-4, -24, 14], [6, -40, 13], [-2, -52, 11], [10, -16, 12], [16, -30, 10]]);
  C(0.95, 0.56, [[-16, -8, 10], [-6, -22, 13], [4, -38, 14], [12, -50, 11], [14, -18, 11], [-14, -30, 9]]);
  const cloudCanvas = clouds.done();

  /* Mountains at the edges */
  const sides = F.layer();
  sides.paint(sides.x0, sides.x1, Y(0.3), H, (x, y) => {
    // Slopes rising from the middle towards each edge.
    const lt = Y(0.46) + Math.pow(Math.max(0, x) / X(0.18), 1.4) * (H - Y(0.46)) + S(4) * noise(x * 0.06, 1, 41);
    const rt = Y(0.36) + Math.pow(Math.max(0, F.DW - x) / (F.DW - X(0.82)), 1.4) * (H - Y(0.36)) + S(4) * noise(x * 0.06, 2, 42);
    if (y < Math.min(lt, rt)) return null;
    return ramp(DARK, 0.65 + (fbm(x * 0.2, y * 0.08, 43) - 0.5) * 0.8 - (y / H) * 0.3, x, y);
  });
  sides.outline("#0a1850", "#8fb8f0");

  /* The temple cliff */
  const rock = F.layer();
  const cx = X(0.6), top = Y(0.36);
  F.tmp.clear();
  F.tmp.paint(cx - S(60), cx + S(60), top - S(4), H, (x, y) => {
    const half = S(22) + (y - top) * 0.32 + S(5) * (noise(y * 0.09, 5, 44) - 0.5);
    const lid = top + S(2) * noise(x * 0.12, 6, 45);
    const dx = x - cx;
    if (Math.abs(dx) > half || y < lid) return null;
    const u = (dx + half) / (2 * half);
    // Tall rock columns lit from the upper left.
    const b = boulder(x, y, S(7), 46, -0.75, -0.6, 2.2);
    if (b.crevice) return STONE[1];
    return ramp(STONE, 0.62 - u * 0.35 + b.lit * 0.9 + (fbm(x * 0.3, y * 0.2, 47) - 0.5) * 0.3, x, y);
  });
  F.tmp.outline("#22337a", "#ffffff");
  F.tmp.blitTo(rock);
  // Trees on the ledges.
  const r = seeded(48);
  for (let i = 0; i < 16; i++) {
    const y = top + S(6) + r() * (Y(0.9) - top);
    const half = S(22) + (y - top) * 0.32;
    foliage(rock, cx + (r() * 2 - 1) * half * 0.85, y, S(4) + r() * S(3), S(2.5) + r() * S(1.5), GREEN, 50 + i);
  }
  shrubs(rock, cx - S(22), cx + S(22), () => top + S(1), 4, S(3.5), GREEN, 49);
  // The long stair down the face.
  for (let i = 0; i <= Math.round(S(70)); i++) {
    const x = Math.round(cx + S(4) + i * 0.48);
    const y = Math.round(top + S(4) + i);
    if (y > H) break;
    const w = Math.max(2, Math.round(S(3)));
    rock.rect(x, x + w, y, y, i % 2 ? "#ffffff" : "#c8d2ec");
    rock.set(x - 1, y, "#8a98c8");
    rock.set(x + w + 1, y, "#8a98c8");
  }
  const big = S(22) >= 12;
  if (big) pagoda(rock, cx - S(4), Math.round(top + S(1)), Math.max(1, Math.round(S(0.9))));
  const flagX = Math.round(cx + S(16)), flagTop = Math.round(top - S(20));
  rock.rect(flagX, flagX, flagTop, top, "#e8e0d0");

  /* A sea of cloud at the foot of the cliff */
  const fog = F.layer();
  const fogBase = H + S(8);
  const r2 = seeded(52);
  const puffs: [number, number, number][] = [];
  for (let x = fog.x0 - S(10); x < fog.x1 + S(10); x += S(14)) puffs.push([x + r2() * S(6), Y(0.9) + r2() * S(8), S(9) + r2() * S(6)]);
  cloud(fog, F.tmp, puffs, fogBase, WHITE, 53);

  const layers = { sky: sky.done(), sides: sides.done(), rock: rock.done(), fog: fog.done() };
  const wind = new Particles("wind", W, H, kind === "strip" ? 5 : 9, k, 21);
  const speed = H / 150;

  return {
    W,
    H,
    draw(ctx, f, p) {
      ctx.imageSmoothingEnabled = false;
      put(ctx, layers.sky, p, 0);
      // Glints on the sea.
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 16; i++) {
        const t = f >> 2;
        ctx.fillRect(Math.round(hash(i, t, 1) * W), Math.round(horizon + 1 + hash(i, t, 2) * (seaBot - horizon - 2)), 2, 1);
      }
      const drift = (f * 0.04 * speed) % (W + 12);
      put(ctx, cloudCanvas, p, 0.6, -drift);
      put(ctx, cloudCanvas, p, 0.6, W + 12 - drift);
      put(ctx, layers.sides, p, 1.5);
      put(ctx, layers.rock, p, 2);
      // The flag waves.
      const fx = flagX - F.ox + Math.round(p * 2);
      const fw = Math.max(4, Math.round(S(7))), fh = Math.max(2, Math.round(S(3)));
      for (let i = 0; i < fw; i++) {
        const wave = Math.round(Math.sin(i / 2 - f / 3) * Math.max(1, S(0.8)));
        ctx.fillStyle = i < fw / 2 ? "#ffd23a" : "#f0b020";
        ctx.fillRect(fx + 1 + i, flagTop + wave, 1, fh);
      }
      flock(ctx, f, W, Math.round(Y(0.2)), k, "#ffffff", 0.4, 0, 3);
      flock(ctx, f, W, Math.round(Y(0.32)), k, "#f4f8ff", 0.3, W * 0.5, 2);
      const fogDrift = Math.round(Math.sin(f / 60) * Math.min(2, S(1.5)));
      put(ctx, layers.fog, p, 3, fogDrift);
      wind.step(ctx, f, speed);
    },
  };
}
