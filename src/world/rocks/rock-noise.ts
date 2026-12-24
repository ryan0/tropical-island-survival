import { mix } from '../../core/maths';

// Smooth random values in space. They depend only on a seed, never on the island's layout, so what is
// drawn from them keeps its shape whatever else changes.

/** A random number from 0 up to 1 for each corner of a grid of whole numbers, and each seed. */
export function latticeRandom(i: number, j: number, k: number, seed: number): number {
  let n =
    Math.imul(i, 374761393) ^
    Math.imul(j, 668265263) ^
    Math.imul(k, 1274126177) ^
    Math.imul(seed, 974634721);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function easeInOut(t: number): number {
  return t * t * (3 - 2 * t);
}

/** The grid's random numbers blended smoothly between its corners: 0 to 1. */
export function valueNoise(x: number, y: number, z: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = easeInOut(x - i);
  const v = easeInOut(y - j);
  const w = easeInOut(z - k);
  const near = mix(
    mix(latticeRandom(i, j, k, seed), latticeRandom(i + 1, j, k, seed), u),
    mix(latticeRandom(i, j + 1, k, seed), latticeRandom(i + 1, j + 1, k, seed), u),
    v,
  );
  const far = mix(
    mix(latticeRandom(i, j, k + 1, seed), latticeRandom(i + 1, j, k + 1, seed), u),
    mix(latticeRandom(i, j + 1, k + 1, seed), latticeRandom(i + 1, j + 1, k + 1, seed), u),
    v,
  );
  return mix(near, far, w);
}
