// Builds every icon and the social preview image from the master artwork, favicon-icon/CCI-favicon.png,
// so they all share its navy pixel frame and summit. Run `npm run brand` after replacing that file.
// No image libraries: a small PNG reader/writer and an area-averaging resize are below.
import { readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SOURCE = "favicon-icon/CCI-favicon.png";
const OUT = "public/";
const FRAME = "#0c1146"; // the artwork's navy border, used behind icons that can't be transparent

/* ---------- a minimal RGBA canvas ---------- */
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];

function canvas(w, h, bg) {
  const px = new Uint8Array(w * h * 4);
  const c = {
    w,
    h,
    px,
    rect(x, y, rw, rh, color) {
      const [r, g, b, a] = hex(color);
      for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++)
        for (let i = Math.max(0, x); i < Math.min(w, x + rw); i++) px.set([r, g, b, a], (j * w + i) * 4);
    },
  };
  if (bg) c.rect(0, 0, w, h, bg);
  return c;
}

/** Paints `img` onto `c` at (x, y) with normal alpha blending. */
function draw(c, img, x, y) {
  for (let j = 0; j < img.h; j++)
    for (let i = 0; i < img.w; i++) {
      const s = (j * img.w + i) * 4;
      const a = img.px[s + 3] / 255;
      if (!a) continue;
      const d = ((y + j) * c.w + x + i) * 4;
      const da = c.px[d + 3] / 255;
      const oa = a + da * (1 - a);
      for (let k = 0; k < 3; k++) c.px[d + k] = Math.round((img.px[s + k] * a + c.px[d + k] * da * (1 - a)) / oa);
      c.px[d + 3] = Math.round(oa * 255);
    }
}

/* ---------- reading the master PNG (8-bit RGBA or RGB, not interlaced) ---------- */
function readPng(buf) {
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  const type = buf[25];
  if (buf[24] !== 8 || (type !== 6 && type !== 2) || buf[28] !== 0) throw new Error(`${SOURCE} must be an 8-bit RGB(A), non-interlaced PNG`);
  const idat = [];
  for (let o = 8; o < buf.length; ) {
    const len = buf.readUInt32BE(o);
    if (buf.toString("ascii", o + 4, o + 8) === "IDAT") idat.push(buf.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = type === 6 ? 4 : 3;
  const stride = w * bpp;
  const out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const cur = new Uint8Array(stride);
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      cur[x] = (v + pred) & 255;
    }
    for (let x = 0; x < w; x++) out.set(bpp === 4 ? cur.subarray(x * 4, x * 4 + 4) : [cur[x * 3], cur[x * 3 + 1], cur[x * 3 + 2], 255], (y * w + x) * 4);
    prev = cur;
  }
  return { w, h, px: out };
}

/** The artwork cropped to its visible pixels and centred on a square, transparent canvas. */
function squareArtwork(img) {
  let x0 = img.w, y0 = img.h, x1 = 0, y1 = 0;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++)
      if (img.px[(y * img.w + x) * 4 + 3] > 24) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  const side = Math.max(x1 - x0, y1 - y0) + 1;
  const sq = { w: side, h: side, px: new Uint8Array(side * side * 4) };
  const ox = Math.floor((side - (x1 - x0 + 1)) / 2);
  const oy = Math.floor((side - (y1 - y0 + 1)) / 2);
  for (let y = y0; y <= y1; y++) sq.px.set(img.px.subarray((y * img.w + x0) * 4, (y * img.w + x1 + 1) * 4), ((y - y0 + oy) * side + ox) * 4);
  return sq;
}

/** Shrinks by averaging every source pixel each target pixel covers (alpha-weighted), which keeps edges clean. */
function resize(img, size) {
  const out = { w: size, h: size, px: new Uint8Array(size * size * 4) };
  const k = img.w / size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0, area = 0;
      const sx0 = x * k, sx1 = (x + 1) * k, sy0 = y * k, sy1 = (y + 1) * k;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const wgt = wy * (Math.min(sx + 1, sx1) - Math.max(sx, sx0));
          const i = (Math.min(sy, img.h - 1) * img.w + Math.min(sx, img.w - 1)) * 4;
          const al = (img.px[i + 3] / 255) * wgt;
          r += img.px[i] * al;
          g += img.px[i + 1] * al;
          b += img.px[i + 2] * al;
          a += al;
          area += wgt;
        }
      }
      if (a > 0) out.px.set([Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round((a / area) * 255)], (y * size + x) * 4);
    }
  return out;
}

/* ---------- PNG and ICO ---------- */
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

function png(c) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(c.w, 0);
  ihdr.writeUInt32BE(c.h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const raw = Buffer.alloc((c.w * 4 + 1) * c.h);
  for (let y = 0; y < c.h; y++) Buffer.from(c.px.buffer, y * c.w * 4, c.w * 4).copy(raw, y * (c.w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** An .ico holding PNG images, which every current browser reads. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, k) => {
    const e = 6 + 16 * k;
    head.writeUInt8(size >= 256 ? 0 : size, e);
    head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

const ART = squareArtwork(readPng(readFileSync(SOURCE)));

/** The artwork at `size` px, optionally inset by `pad` on a solid background. */
const iconPng = (size, { bg, pad = 0 } = {}) => {
  const c = canvas(size, size, bg);
  draw(c, resize(ART, size - 2 * pad), pad, pad);
  return png(c);
};

/* ---------- a 5 × 7 pixel font for the social image ---------- */
const FONT = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ",": [".....", ".....", ".....", ".....", ".....", "..#..", ".#..."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  "·": [".....", ".....", ".....", "..#..", ".....", ".....", "....."],
};

function text(c, str, x, y, scale, color, shadow) {
  [...str].forEach((ch, k) => {
    const g = FONT[ch];
    if (!g) throw new Error(`No pixel glyph for "${ch}"`);
    g.forEach((row, j) =>
      [...row].forEach((on, i) => {
        if (on !== "#") return;
        const px = x + (k * 6 + i) * scale;
        const py = y + j * scale;
        if (shadow) c.rect(px + Math.ceil(scale / 2), py + Math.ceil(scale / 2), scale, scale, shadow);
        c.rect(px, py, scale, scale, color);
      })
    );
  });
}

/** 1200 × 630 preview shown when a link to the site is shared. */
function socialImage() {
  const c = canvas(1200, 630, "#121843");
  // A few stars, then stepped hills along the bottom in the icon's colours.
  for (const [x, y] of [[140, 60], [380, 92], [620, 48], [930, 80], [1110, 140], [1040, 40], [1150, 420]]) c.rect(x, y, 6, 6, "#b4b8ea");
  const hills = [[0, 560], [120, 540], [240, 520], [360, 545], [480, 565], [600, 535], [720, 510], [840, 530], [960, 550], [1080, 525]];
  hills.forEach(([x, y]) => c.rect(x, y, 120, 630 - y, "#28349a"));
  hills.forEach(([x, y]) => c.rect(x, y + 40, 120, 630 - y, "#3133a3"));
  c.rect(0, 600, 1200, 30, FRAME);
  draw(c, resize(ART, 300), 90, 104);
  text(c, "CUPCAKE", 440, 112, 9, "#fff4ee", "#0a0d2e");
  text(c, "COFFEE", 440, 196, 9, "#fff4ee", "#0a0d2e");
  text(c, "ICECREAM", 440, 280, 9, "#fff4ee", "#0a0d2e");
  text(c, "TRACK THE SKILLS,", 440, 380, 4, "#ff9f6e");
  text(c, "NOT THE PLATFORMS.", 440, 420, 4, "#ff9f6e");
  text(c, "DSA · OS · DBMS · CN · OOP · SYSTEM DESIGN", 96, 480, 3, "#b4b8ea");
  return png(c);
}

/* ---------- write everything ---------- */
const files = {
  "favicon.ico": ico([16, 32, 48].map((size) => ({ size, data: iconPng(size) }))),
  "favicon-16.png": iconPng(16),
  "favicon-32.png": iconPng(32),
  "favicon-96.png": iconPng(96),
  // iOS fills transparency with black, so the touch icon sits on the frame colour.
  "apple-touch-icon.png": iconPng(180, { bg: FRAME, pad: 12 }),
  "icon-192.png": iconPng(192),
  "icon-512.png": iconPng(512),
  // Maskable icons can be cropped to a circle; keep the art inside the central safe zone.
  "icon-maskable-512.png": iconPng(512, { bg: FRAME, pad: 72 }),
  "og-image.png": socialImage(),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(OUT + name, data);
  console.log(`${OUT}${name}  ${data.length} bytes`);
}
// The in-app logo (header, sidebar, footer) uses the same artwork, bundled by Vite.
writeFileSync("src/brand/logo-128.png", iconPng(128));
console.log("src/brand/logo-128.png");
