// What a stone is carved with (stone-recipes.ts): how far a point is outside a solid, below 0
// inside it, and the noise that roughens it. All in metres, for a stone of one metre's size.

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** How far a point is outside a solid; below 0 inside it. */
export type Solid = (x: number, y: number, z: number) => number;

/** A random number from 0 up to 1 for each corner of a grid of whole numbers, and each seed. */
export function randomAt(i: number, j: number, k: number, seed: number): number {
  let n =
    Math.imul(i, 374761393) ^
    Math.imul(j, 668265263) ^
    Math.imul(k, 1274126177) ^
    Math.imul(seed, 974634721);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  n = Math.imul(n ^ (n >>> 15), 668265263);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const eased = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
export const smoothstep = (from: number, to: number, value: number) =>
  eased(clamp((value - from) / (to - from), 0, 1));

/** Smooth random numbers in space: 0 to 1. */
export function noise(x: number, y: number, z: number, seed: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [eased(x - i), eased(y - j), eased(z - k)];
  const edge = (jj: number, kk: number) =>
    mix(randomAt(i, jj, kk, seed), randomAt(i + 1, jj, kk, seed), u);
  return mix(mix(edge(j, k), edge(j + 1, k), v), mix(edge(j, k + 1), edge(j + 1, k + 1), v), w);
}

/** Noise in three layers, each finer and fainter: 0 to 1. */
export function layered(x: number, y: number, z: number, seed: number): number {
  return (
    (4 * noise(x, y, z, seed) +
      2 * noise(x * 2.03 + 1.7, y * 2.03 + 3.1, z * 2.03 + 5.3, seed + 7) +
      noise(x * 4.1 + 4.2, y * 4.1 + 8.1, z * 4.1 + 2.3, seed + 14)) /
    7
  );
}

/** The further in of two solids' walls, their corner rounded by `round`: what is in both. */
export function inBoth(a: number, b: number, round: number): number {
  const near = Math.max(round - Math.abs(a - b), 0) / round;
  return Math.max(a, b) + (near * near * round) / 4;
}

/** What is in either of two solids, the crease between them filled by `round`. */
export const inEither = (a: number, b: number, round: number) => -inBoth(-a, -b, round);

export interface Hollows {
  /** How far apart they are, on the whole. */
  apart: number;
  /** The smallest and largest of them, as a share of that. */
  size: readonly [number, number];
  /** How many of the places for one have one. */
  share: number;
  seed: number;
}

/**
 * How deep a point is in the hollows eaten out of a stone: round, scattered at random; above 0
 * inside one. (Where two meet, the rock between them is left as a crest, as rain leaves it.)
 */
export function inHollows(p: Point, { apart, size, share, seed }: Hollows): number {
  const [x, y, z] = [p.x / apart, p.y / apart, p.z / apart];
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let deepest = -1;
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      for (let dk = -1; dk <= 1; dk++) {
        const [ci, cj, ck] = [i + di, j + dj, k + dk];
        if (randomAt(ci, cj, ck, seed) > share) continue;
        const radius = mix(size[0], size[1], randomAt(ci, cj, ck, seed + 1));
        const deep =
          radius -
          Math.hypot(
            x - ci - randomAt(ci, cj, ck, seed + 2),
            y - cj - randomAt(ci, cj, ck, seed + 3),
            z - ck - randomAt(ci, cj, ck, seed + 4),
          );
        deepest = Math.max(deepest, deep);
      }
    }
  }
  return deepest * apart;
}

/**
 * A solid with hollows eaten out of it, no deeper than so much under its own surface (so that
 * none goes through, and a wide one has a floor), their edges worn round by `round`.
 */
export function eatenOut(
  distance: number,
  hollows: number,
  deepest: number,
  round: number,
): number {
  return inBoth(distance, Math.min(hollows, distance + deepest), round);
}

/** How far a point is from a rod with round ends. */
export function fromRod(p: Point, a: Point, b: Point, radius: number): number {
  const [ax, ay, az] = [p.x - a.x, p.y - a.y, p.z - a.z];
  const [bx, by, bz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const along = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(ax - bx * along, ay - by * along, az - bz * along) - radius;
}
