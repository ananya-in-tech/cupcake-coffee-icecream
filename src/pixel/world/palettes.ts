import type { SceneId } from "../../background/scenes";

/* ---------- colour helpers (plain "#rrggbb" strings, the only form the pixel engine accepts) ---------- */

const hex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
const rgb = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** Blend two colours: t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgb(a), [br, bg, bb] = rgb(b);
  return "#" + hex(ar + (br - ar) * t) + hex(ag + (bg - ag) * t) + hex(ab + (bb - ab) * t);
}

/**
 * Light a daytime ramp for another time of day: `dark` moves it towards the night ramp, then `tint` warms the
 * lighter entries (the ones catching the sun) more than the shadows, as sunset light does.
 */
export function grade(day: readonly string[], night: readonly string[], dark: number, tint: string, amount: number): string[] {
  return day.map((c, i) => {
    const t = day.length > 1 ? i / (day.length - 1) : 1;
    return mix(mix(c, night[i] ?? c, dark), tint, amount * (0.25 + 0.75 * t));
  });
}

/* ---------- base ramps: the same landscape in full daylight and in the dark of night (dark → light) ---------- */

const ROCK = { day: ["#44467e", "#585b96", "#7074ae", "#8a8ec4", "#a6a8d6", "#c4c2e4", "#e0d8f0"], night: ["#0c0e48", "#141860", "#1c2074", "#262a88", "#32369c", "#4246ae", "#5a5ac0"] };
const ROCK_FAR = { day: ["#7f8bd0", "#98a4dc", "#b2bce8", "#cdd4f2"], night: ["#1c2270", "#262c84", "#323898", "#4044aa"] };
const FOLIAGE = { day: ["#1c5a3a", "#2a7a3c", "#3f9a38", "#68b82e", "#9ad02c", "#d0e83a"], night: ["#0a2a38", "#103a48", "#18504e", "#206258", "#2a7660", "#368a68"] };
const SEA = { day: ["#1d52c8", "#2766d6", "#337ae2", "#4a90ec", "#68a8f2", "#8cc2f8", "#b6dcfb"], night: ["#0a1048", "#101860", "#182278", "#222e90", "#2e3ca4", "#3e4eb8", "#5262c8"] };
const MIST = { day: ["#c4d4f4", "#dce6fa", "#f4f6ff"], night: ["#3a3a98", "#4c4cac", "#6262c0"] };
const BLOSSOM = { day: ["#8a1c6a", "#c42a90", "#ec4ab6", "#ff8ad0", "#ffc4ec"], night: ["#3a1060", "#5a1a84", "#8a2aa0", "#c050c0", "#e888d8"] };
const WOOD = { day: ["#3a2418", "#5a3a22", "#8a5a30", "#b87a40", "#e0a060"], night: ["#14103a", "#201a52", "#322868", "#4a3a7c", "#665090"] };
const ROOF = { day: ["#232a60", "#323a7c", "#46509a", "#6670b8"], night: ["#0a0c3c", "#10144e", "#181c62", "#242a78"] };

export interface CloudPalette { line: string; shade: string; lo: string; mid: string; hi: string }

export interface Sun {
  kind: "sun" | "moon" | "glow" | "none";
  /** Centre and radius in design pixels. */
  x: number;
  y: number;
  r: number;
  /** Dark → light across the disc. */
  core: string[];
  halo: string;
  /** How far the halo reaches, in radii, and how strong it is (0–1). */
  haloReach: number;
  haloStrength: number;
}

export interface Palette {
  id: SceneId;
  sky: string[];
  sun: Sun;
  /** 0 (none) to 1 (a full night's worth) of stars. */
  stars: number;
  cloud: CloudPalette;
  /** How many of the sky's clouds are out, 0–1. */
  clouds: number;
  rock: string[];
  rockFar: string[];
  /** Rock seen through haze, for the middle distance. */
  rockMid: string[];
  foliage: string[];
  sea: string[];
  mist: string[];
  blossom: string[];
  wood: string[];
  roof: string[];
  /** Brightness of lanterns and lit windows, 0–1. */
  glow: number;
  /** Colour of the glittering on the water. */
  glint: string;
  /** Outline colours for painted objects: edges in shadow, and edges facing the sky. */
  line: string;
  rim: string;
  /** Bird silhouettes; null when the birds are asleep. */
  bird: string | null;
}

interface Look {
  sky: string[];
  sun: Sun;
  stars: number;
  cloud: CloudPalette;
  clouds: number;
  dark: number;
  tint: string;
  tintAmount: number;
  glow: number;
  glint: string;
  line: string;
  rim: string;
  bird: string | null;
}

// Sun and moon positions are in the 480 × 270 design, taken from the original paintings: the right-hand sky above the sea.
const LOOKS: Record<SceneId, Look> = {
  "before-dawn": {
    sky: ["#0a0a3a", "#100f4a", "#18145e", "#231a74", "#2f2088", "#43299a", "#5d36ac", "#7c46b9", "#9d5cc6", "#c07dd6"],
    sun: { kind: "glow", x: 382, y: 122, r: 9, core: ["#7a46b0", "#9c5cc4", "#c07dd6", "#d9a0e4"], halo: "#b070d0", haloReach: 4, haloStrength: 0.55 },
    stars: 0.8,
    cloud: { line: "#2a1c74", shade: "#4a2c94", lo: "#6a3ca8", mid: "#8a58bc", hi: "#b080d0" },
    clouds: 0.5, dark: 0.88, tint: "#8a50b8", tintAmount: 0.2, glow: 0.95, glint: "#b890e0", line: "#0a0838", rim: "#8a60c0", bird: null,
  },
  dawn: {
    sky: ["#232a8c", "#2c34a0", "#3a3fb4", "#4c48c4", "#6252d0", "#7c5ad4", "#a066d0", "#c878c0", "#ee9a98", "#ffbc80"],
    sun: { kind: "sun", x: 382, y: 118, r: 9, core: ["#ff9a40", "#ffb458", "#ffd078", "#fff0b0"], halo: "#ffb070", haloReach: 4.5, haloStrength: 0.6 },
    stars: 0.1,
    cloud: { line: "#7a4ca8", shade: "#d9688a", lo: "#ff9a68", mid: "#ffc08a", hi: "#ffe4b8" },
    clouds: 0.8, dark: 0.42, tint: "#ff9a5a", tintAmount: 0.32, glow: 0.5, glint: "#ffcf90", line: "#241a64", rim: "#ffb078", bird: "#4a2a6a",
  },
  morning: {
    sky: ["#2f7fe8", "#3f90f0", "#55a2f4", "#6cb4f6", "#85c5f8", "#a0d4f9", "#bde0f8", "#d9eaf4", "#f0eed0", "#fff0b0"],
    sun: { kind: "sun", x: 385, y: 99, r: 11, core: ["#ffe488", "#fff0a8", "#fff8d0", "#ffffff"], halo: "#fff4c0", haloReach: 4, haloStrength: 0.55 },
    stars: 0,
    cloud: { line: "#9aa8e0", shade: "#d4d8f0", lo: "#fff0dc", mid: "#fff8ea", hi: "#ffffff" },
    clouds: 1, dark: 0, tint: "#ffe8b0", tintAmount: 0.14, glow: 0.15, glint: "#fff6c8", line: "#2a3478", rim: "#fff0c0", bird: "#2e3a7a",
  },
  afternoon: {
    sky: ["#1a64d8", "#2272e2", "#2e82ea", "#3f93f0", "#52a4f4", "#68b4f6", "#82c4f8", "#9cd2f9", "#b6dffa", "#d0ebfb"],
    sun: { kind: "sun", x: 387, y: 64, r: 11, core: ["#fff1a0", "#fff6c0", "#fffbe0", "#ffffff"], halo: "#fff6d0", haloReach: 3.6, haloStrength: 0.5 },
    stars: 0,
    cloud: { line: "#8fa0e0", shade: "#c4cdf2", lo: "#ffe4d8", mid: "#fff4ee", hi: "#ffffff" },
    clouds: 1, dark: 0, tint: "#ffffff", tintAmount: 0, glow: 0.1, glint: "#f2fbff", line: "#26306e", rim: "#ffffff", bird: "#2a3278",
  },
  "before-dusk": {
    sky: ["#3a52d0", "#4a5ede", "#5e66e6", "#7470ea", "#8c7aec", "#a888ec", "#c898e4", "#e4a8d8", "#f6bcc0", "#ffd4a4"],
    sun: { kind: "sun", x: 383, y: 110, r: 14, core: ["#ffe08a", "#ffeaa0", "#fff4c4", "#fffbe8"], halo: "#ffe8b8", haloReach: 3.4, haloStrength: 0.5 },
    stars: 0.04,
    cloud: { line: "#7a62c4", shade: "#b48ad8", lo: "#e8a8d8", mid: "#ffc4d8", hi: "#ffe8e8" },
    clouds: 0.9, dark: 0.2, tint: "#d8a8d8", tintAmount: 0.22, glow: 0.35, glint: "#ffe6b4", line: "#2a2a78", rim: "#ffd8c0", bird: "#3a3a80",
  },
  dusk: {
    sky: ["#302fa4", "#3e38b6", "#5440c4", "#6f4ccc", "#8f58cc", "#b366c0", "#d87ab0", "#f28f98", "#ffab78", "#ffc86a"],
    sun: { kind: "sun", x: 385, y: 106, r: 13, core: ["#ffb030", "#ffc850", "#ffdc78", "#fff0a8"], halo: "#ffc060", haloReach: 4, haloStrength: 0.6 },
    stars: 0.05,
    cloud: { line: "#7a3c98", shade: "#d4607c", lo: "#ff8a58", mid: "#ffb070", hi: "#ffd890" },
    clouds: 1, dark: 0.4, tint: "#ff8a50", tintAmount: 0.4, glow: 0.6, glint: "#ffd890", line: "#241a64", rim: "#ffb070", bird: "#3a1c60",
  },
  evening: {
    sky: ["#0e1260", "#141a78", "#1c2290", "#2a2aa4", "#3c32b4", "#5a3cbe", "#7c48c4", "#a65ac0", "#d4709e", "#ffa070"],
    sun: { kind: "sun", x: 380, y: 108, r: 18, core: ["#ffc030", "#ffd050", "#ffe27c", "#fff4b0"], halo: "#ffb070", haloReach: 3.2, haloStrength: 0.55 },
    stars: 0.45,
    cloud: { line: "#3a2a88", shade: "#7a3a9c", lo: "#c4587e", mid: "#f08a78", hi: "#ffbc90" },
    clouds: 0.8, dark: 0.78, tint: "#a070d0", tintAmount: 0.22, glow: 0.85, glint: "#ffc890", line: "#0c0c48", rim: "#c08ad0", bird: "#1a1850",
  },
  night: {
    sky: ["#080a38", "#0c1048", "#10175a", "#141e70", "#1a2686", "#222f98", "#2a3aa8", "#3345b4", "#3d51c0", "#485ccb"],
    sun: { kind: "moon", x: 385, y: 64, r: 11, core: ["#b4c2ee", "#ccd8f6", "#e4ecff", "#ffffff"], halo: "#8a9ce0", haloReach: 3.4, haloStrength: 0.4 },
    stars: 1,
    cloud: { line: "#161a64", shade: "#262a84", lo: "#3a3a9c", mid: "#5254b4", hi: "#7a78cc" },
    clouds: 0.6, dark: 1, tint: "#4a50c0", tintAmount: 0, glow: 1, glint: "#cfe0ff", line: "#080a34", rim: "#5a60c8", bird: null,
  },
};

const cache = new Map<SceneId, Palette>();

/** Every colour the painter needs for one time of day. */
export function paletteFor(id: SceneId): Palette {
  const hit = cache.get(id);
  if (hit) return hit;
  const L = LOOKS[id];
  const g = (b: { day: readonly string[]; night: readonly string[] }) => grade(b.day, b.night, L.dark, L.tint, L.tintAmount);
  const horizon = L.sky[L.sky.length - 1];
  const rockFar = g(ROCK_FAR);
  const p: Palette = {
    id,
    sky: L.sky,
    sun: L.sun,
    stars: L.stars,
    cloud: L.cloud,
    clouds: L.clouds,
    rock: g(ROCK),
    rockFar: [...rockFar, mix(rockFar[3], horizon, 0.55)],
    rockMid: g(ROCK).map((c) => mix(c, horizon, 0.28)),
    foliage: g(FOLIAGE),
    sea: g(SEA),
    mist: g(MIST),
    blossom: grade(BLOSSOM.day, BLOSSOM.night, L.dark * 0.7, L.tint, L.tintAmount * 0.5),
    wood: g(WOOD),
    roof: g(ROOF),
    glow: L.glow,
    glint: L.glint,
    line: L.line,
    rim: L.rim,
    bird: L.bird,
  };
  cache.set(id, p);
  return p;
}
