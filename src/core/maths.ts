/** Three numbers: x, y and z, or red, green and blue. */
export type Triple = readonly [number, number, number];
/** A colour as red, green and blue. */
export type Rgb = readonly [red: number, green: number, blue: number];

/** A full turn, in radians. */
export const FULL_TURN = Math.PI * 2;
export const HALF_TURN = Math.PI;
export const RADIANS_IN_A_DEGREE = Math.PI / 180;

/** The golden angle (radians): each of many turned by it from the last, no two line up. */
export const GOLDEN_ANGLE = 2.39996;

/**
 * Which way the nth of many things stands from their middle, each turned by the golden angle from the
 * one before: however many there are, they are spread evenly and none stands behind another.
 */
export const goldenTurn = (nth: number): number => nth * FULL_TURN * 0.382;

export function clamp(value: number, low: number, high: number): number {
  return value < low ? low : value > high ? high : value;
}

/** A share, 0 to 1, as a picture of bytes holds it. */
export function toByte(share: number): number {
  return Math.round(255 * clamp(share, 0, 1));
}

/** 0 at `from`, 1 at `to`, easing in and out between. `from` may be the larger of the two. */
export function smoothstep(from: number, to: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * The length of a line whose sides are these: two of them on the flat, three in space. In place of
 * Math.hypot, which guards against numbers no island has and takes twice as long or more: the start
 * asks some millions of times, and was a fourteenth part longer by it; and so do the frame's own loops.
 */
export function lengthOfSides(x: number, y: number, z = 0): number {
  return Math.sqrt(x * x + y * y + z * z);
}

/** `share` of the way from `from` to `to`, as GLSL's mix. */
export function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** `share` of the way through a range. */
export const between = ([from, to]: readonly [number, number], share: number): number =>
  mix(from, to, share);

/** The colour that share of the way from one to another. */
export const mixedColours = (from: Rgb, to: Rgb, share: number): Rgb => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
  mix(from[2], to[2], share),
];

/**
 * How many pixels a metre spans at a metre from the eye: what turns a size in the world into a
 * size on the screen, for things drawn as points. `fieldOfView` is the camera's, in degrees from
 * top to bottom; `viewHeight` the picture's height in pixels.
 */
export function pixelsPerMetreAtAMetre(fieldOfView: number, viewHeight: number): number {
  return (viewHeight * 0.5) / Math.tan((fieldOfView * Math.PI) / 360);
}

/** `index` brought into 0 up to `count`, going round: -1 is the last. */
export function wrap(index: number, count: number): number {
  return ((index % count) + count) % count;
}
