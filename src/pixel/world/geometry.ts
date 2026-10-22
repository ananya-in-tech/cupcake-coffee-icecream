/**
 * The shape of the valley, in "design pixels": the whole scene is laid out on a fixed 480 × 270 grid (16:9, like the
 * original paintings) and scaled up whole-number times, so every pixel stays square and crisp at any screen size.
 * Painting and animation both read their positions from here, so the warrior always runs on the bridge that was drawn.
 */

export const DW = 480;
export const DH = 270;
/** Where the sea meets the sky. */
export const HORIZON = 128;

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The rope bridge: where it starts and ends, and how far the deck sags in the middle. */
export const BRIDGE = { x0: 226, x1: 400, yL: 182, yR: 179, sag: 13 };

const along = (x: number) => clamp01((x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0));

/** Height of the walkway at x. */
export function deckY(x: number): number {
  const t = along(x);
  return lerp(BRIDGE.yL, BRIDGE.yR, t) + BRIDGE.sag * Math.sin(Math.PI * t);
}

/** Height of the handrail rope at x. */
export function railY(x: number): number {
  const t = along(x);
  return lerp(161, 160, t) + 22 * Math.sin(Math.PI * t);
}

/** Posts at the ends of the bridge. */
export const POSTS = [226, 247, 398];

/** Right-hand edge of the big cliff on the left, at height y. */
export function leftCliffEdge(y: number): number {
  if (y < 110) return 252 - (110 - y) * 0.1;
  if (y < 168) return lerp(252, 226, smooth((y - 110) / 58));
  // The bridge lands on a flat ledge here, so the edge holds still for the height of the walkway and its posts.
  if (y < 192) return 226;
  if (y < 216) return lerp(226, 257, smooth((y - 192) / 24));
  return lerp(257, 262, (y - 216) / 54);
}

/** Top of the left cliff at x (smaller y is higher). The canopy reaches the top of the frame on the far left. */
export function leftCliffTop(x: number): number {
  if (x < 100) return 0;
  return 8 + smooth(clamp01((x - 100) / 150)) * 72;
}

/** Left edge of the cliff on the right below the bridge. */
export function rightCliffEdge(y: number): number {
  return y < 178 ? 420 : lerp(398, 392, clamp01((y - 178) / 92));
}

/** The right-hand cliff's top at x: the bridge landing, rising to the spire with the blossom tree. */
export function rightCliffTop(x: number): number {
  if (x < 404) return 180;
  if (x < 420) return 178;
  return lerp(178, 126, smooth(clamp01((x - 420) / 28)));
}

/** Bridge geometry sanity, used by tests. */
export const bridgeSpan = () => BRIDGE.x1 - BRIDGE.x0;
