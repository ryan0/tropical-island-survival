import { mix } from '../core/maths';

// Smooth random values in space. They depend only on a seed, never on the island's layout, so what is
// drawn from them keeps its shape whatever else changes.

// (one large odd number for each way across the grid and one for the seed: what tells its corners apart)
const alongI = (i: number) => Math.imul(i, 374761393);
const alongJ = (j: number) => Math.imul(j, 668265263);
const alongK = (k: number) => Math.imul(k, 1274126177);
const ofSeed = (seed: number) => Math.imul(seed, 974634721);

function scrambled(corner: number): number {
  const n = Math.imul(corner ^ (corner >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** A random number from 0 up to 1 for each corner of a grid of whole numbers, and each seed. */
export function latticeRandom(i: number, j: number, k: number, seed: number): number {
  return scrambled(alongI(i) ^ alongJ(j) ^ alongK(k) ^ ofSeed(seed));
}

function easeInOut(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * The grid's random numbers blended smoothly between its corners: 0 to 1. (Asked eight million times as the page
 * starts, so what its eight corners share is worked out once.)
 */
export function valueNoise(x: number, y: number, z: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = easeInOut(x - i);
  const v = easeInOut(y - j);
  const w = easeInOut(z - k);
  const left = alongI(i);
  const right = alongI(i + 1);
  const low = alongJ(j) ^ ofSeed(seed);
  const high = alongJ(j + 1) ^ ofSeed(seed);
  const between = (across: number) =>
    mix(
      mix(scrambled(left ^ low ^ across), scrambled(right ^ low ^ across), u),
      mix(scrambled(left ^ high ^ across), scrambled(right ^ high ^ across), u),
      v,
    );
  return mix(between(alongK(k)), between(alongK(k + 1)), w);
}
