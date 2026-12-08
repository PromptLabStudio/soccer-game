// pitch.js — field geometry and the 2.5D projection.
//
// The match is simulated on a flat top-down field (x: -50..50, y: -32..32),
// then drawn with a low-angle perspective: the far touchline is squeezed
// toward the horizon and everything scales down with distance. A ball's
// height (z) lifts it off the ground while its shadow stays put, which is
// what makes a shot visibly rise.

export const FIELD = {
  halfW: 50,
  halfH: 32,
  goalHalf: 8, // goal mouth is 16 units wide
  goalDepth: 4,
};

export const CANVAS = { w: 1280, h: 800 };

// Horizon and near-edge screen rows for the pitch.
const FAR_Y = 168;
const NEAR_Y = 740;
const HORIZON_CX = 640;

function depth01(y) {
  return (y + FIELD.halfH) / (FIELD.halfH * 2);
}

// Perspective factor: 0 at the far touchline, 1 at the near one.
function persp(y) {
  return Math.pow(depth01(y), 1.35);
}

// Project a world point (x, y) with height z to screen space.
// Returns screen position, the ground position under it, and a size scale.
export function project(x, y, z = 0) {
  const u = persp(y);
  const screenY = FAR_Y + (NEAR_Y - FAR_Y) * u;
  const halfW = 585 * (0.52 + 0.48 * u);
  const screenX = HORIZON_CX + (x / FIELD.halfW) * halfW;
  const scale = 0.55 + 0.45 * u;
  const lift = z * (44 + 58 * u);
  return { x: screenX, y: screenY - lift, groundY: screenY, s: scale };
}

// The four corners of the pitch on screen, for drawing the outline.
export function pitchCorners() {
  return [
    project(-FIELD.halfW, -FIELD.halfH),
    project(FIELD.halfW, -FIELD.halfH),
    project(FIELD.halfW, FIELD.halfH),
    project(-FIELD.halfW, FIELD.halfH),
  ];
}

// A point on the ground along the segment a->b at parameter t, in world units.
export function lerpPoint(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}
