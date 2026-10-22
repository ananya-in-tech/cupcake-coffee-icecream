import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { SCENE_IDS } from "../src/background/scenes";
import { paletteFor, mix, grade } from "../src/pixel/world/palettes";
import { BRIDGE, DH, DW, HORIZON, POSTS, deckY, leftCliffEdge, railY } from "../src/pixel/world/geometry";
import { warriorAt } from "../src/pixel/world/animate";

const HEX = /^#[0-9a-f]{6}$/;
const colors = (p: ReturnType<typeof paletteFor>) => [
  ...p.sky, ...p.rock, ...p.rockFar, ...p.rockMid, ...p.foliage, ...p.sea, ...p.mist, ...p.blossom, ...p.wood, ...p.roof, ...p.sun.core,
  ...Object.values(p.cloud), p.glint, p.line, p.rim, p.sun.halo, ...(p.bird ? [p.bird] : []),
];

describe("palettes", () => {
  for (const id of SCENE_IDS) {
    it(`${id}: every colour is a plain #rrggbb the pixel engine accepts`, () => {
      for (const c of colors(paletteFor(id))) assert.match(c, HEX);
    });
  }
  it("has a palette for each of the eight times of day, with the same ramp lengths", () => {
    const first = paletteFor(SCENE_IDS[0]);
    for (const id of SCENE_IDS) {
      const p = paletteFor(id);
      assert.equal(p.id, id);
      assert.equal(p.sky.length, first.sky.length);
      assert.equal(p.rock.length, first.rock.length);
      assert.equal(p.foliage.length, first.foliage.length);
      assert.equal(p.sea.length, first.sea.length);
    }
  });
  it("gets darker towards night and lighter by day", () => {
    const lum = (c: string) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
    const avg = (xs: string[]) => xs.reduce((a, c) => a + lum(c), 0) / xs.length;
    assert.ok(avg(paletteFor("afternoon").sky) > avg(paletteFor("dusk").sky));
    assert.ok(avg(paletteFor("dusk").sky) > avg(paletteFor("night").sky));
    assert.ok(avg(paletteFor("afternoon").rock) > avg(paletteFor("night").rock));
  });
  it("lights lanterns brightest at night and dimmest in daylight", () => {
    assert.ok(paletteFor("night").glow > paletteFor("dusk").glow);
    assert.ok(paletteFor("dusk").glow > paletteFor("afternoon").glow);
  });
  it("shows stars only at night, the sun by day and the moon at night", () => {
    assert.equal(paletteFor("afternoon").stars, 0);
    assert.ok(paletteFor("night").stars > 0.9);
    assert.equal(paletteFor("night").sun.kind, "moon");
    assert.equal(paletteFor("morning").sun.kind, "sun");
  });
  it("lets the birds sleep at night", () => {
    assert.equal(paletteFor("night").bird, null);
    assert.ok(paletteFor("afternoon").bird);
  });
  it("mixes colours", () => {
    assert.equal(mix("#000000", "#ffffff", 0), "#000000");
    assert.equal(mix("#000000", "#ffffff", 1), "#ffffff");
    assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
    assert.deepEqual(grade(["#101010", "#f0f0f0"], ["#000000", "#000000"], 0, "#ffffff", 0), ["#101010", "#f0f0f0"]);
  });
});

describe("valley geometry", () => {
  it("is 16:9 like the original paintings", () => assert.equal(DW / DH, 16 / 9));
  it("keeps the whole scene a whole number of times the design size at common screens", () => {
    assert.equal(1920 / DW, 4);
    assert.equal(1080 / DH, 4);
  });
  it("puts the horizon inside the picture", () => assert.ok(HORIZON > 0 && HORIZON < DH));
  it("lets the bridge sag in the middle and meet the cliffs at both ends", () => {
    const mid = (BRIDGE.x0 + BRIDGE.x1) / 2;
    assert.ok(deckY(mid) > deckY(BRIDGE.x0) + 8);
    assert.ok(deckY(mid) > deckY(BRIDGE.x1) + 8);
    assert.ok(Math.abs(deckY(BRIDGE.x0) - BRIDGE.yL) < 0.01);
    assert.ok(Math.abs(deckY(BRIDGE.x1) - BRIDGE.yR) < 0.01);
  });
  it("keeps the handrail above the deck along the whole bridge", () => {
    for (let x = BRIDGE.x0; x <= BRIDGE.x1; x++) assert.ok(railY(x) < deckY(x), `rail below deck at ${x}`);
  });
  it("keeps the bridge inside the picture, between the cliffs", () => {
    assert.ok(BRIDGE.x0 >= leftCliffEdge(BRIDGE.yL) - 4);
    assert.ok(BRIDGE.x1 < DW);
    for (const p of POSTS) assert.ok(p >= BRIDGE.x0 && p <= BRIDGE.x1);
  });
  it("varies smoothly: the deck never jumps by more than a pixel between neighbours", () => {
    for (let x = BRIDGE.x0; x < BRIDGE.x1; x++) assert.ok(Math.abs(deckY(x + 1) - deckY(x)) < 1);
  });
});

describe("the warrior", () => {
  const cycle = 2 * (118 + 26);
  it("always stays on the bridge", () => {
    for (let f = 0; f < cycle * 2; f++) {
      const w = warriorAt(f);
      assert.ok(w.x >= BRIDGE.x0 && w.x <= BRIDGE.x1, `off the bridge at frame ${f}: ${w.x}`);
    }
  });
  it("runs right, rests, runs back, rests, and repeats", () => {
    assert.equal(warriorAt(1).dir, 1);
    assert.equal(warriorAt(1).running, true);
    assert.equal(warriorAt(130).running, false);
    assert.equal(warriorAt(130).dir, 1);
    assert.equal(warriorAt(200).dir, -1);
    assert.equal(warriorAt(200).running, true);
    assert.equal(warriorAt(cycle - 5).running, false);
    assert.equal(warriorAt(cycle + 1).dir, 1);
  });
  it("reaches both ends of the bridge", () => {
    const xs = Array.from({ length: cycle }, (_, f) => warriorAt(f).x);
    assert.ok(Math.min(...xs) < BRIDGE.x0 + 12);
    assert.ok(Math.max(...xs) > BRIDGE.x1 - 12);
  });
  it("moves smoothly while running", () => {
    for (let f = 0; f < 117; f++) assert.ok(Math.abs(warriorAt(f + 1).x - warriorAt(f).x) < 2);
  });
  it("is a pure function of the frame, so every canvas shows the same moment", () => {
    for (const f of [0, 7, 99, 400]) assert.deepEqual(warriorAt(f), warriorAt(f));
  });
});
