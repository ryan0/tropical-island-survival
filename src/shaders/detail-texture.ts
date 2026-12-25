import type { DataTexture } from 'three';
import { toByte, wrap } from '../core/maths';
import { randomFrom, type Random } from '../core/random';
import { createWrappingNoise } from '../core/wrapping-noise';
import { repeatingPicture } from './repeating-picture';
import { createSmallWaves, type SmallWaves, type SmallWavesKind } from './small-waves';

const SIZE = 256;
const DOTS = SIZE * SIZE;
// A number of its own, so that the island's layout (which has its own generator) is untouched.
const SEED = 20260711;
const WAVES: SmallWavesKind = {
  count: 46,
  crestsAcross: [2, 26],
  withTheWind: { share: 0.7, way: 0.6, upToAside: 0.95 },
  heightFallsOff: 1.7,
};
// Scales the slope so that this many times the typical slope fills the 0..255 range.
const SLOPE_RANGE = 2.6;
// Smooth blotches at four sizes (cells per tile), from the broad one to the fine one.
const BLOTCHES = [
  { cells: 4, weight: 0.5 },
  { cells: 8, weight: 0.27 },
  { cells: 16, weight: 0.15 },
  { cells: 32, weight: 0.08 },
];
// Cells per tile of the two nets of lines: the coarse one and the fine one.
const COARSE_NET_CELLS = 17;
const FINE_NET_CELLS = 41;

/** Sharper crests and flatter troughs. Returns the scale that maps the slopes into the 0..255 range. */
function sharpenCrests(waves: SmallWaves): { heightSpread: number; slopeScale: number } {
  const { height, slopeAcross, slopeDown } = waves;
  let heightSquares = 0;
  for (let dot = 0; dot < DOTS; dot++) heightSquares += height[dot] * height[dot];
  const heightSpread = Math.sqrt(heightSquares / DOTS);

  let slopeSquares = 0;
  for (let dot = 0; dot < DOTS; dot++) {
    const sharpening = Math.max(0.2, 1 + (0.7 * height[dot]) / heightSpread);
    slopeAcross[dot] *= sharpening;
    slopeDown[dot] *= sharpening;
    slopeSquares += slopeAcross[dot] * slopeAcross[dot] + slopeDown[dot] * slopeDown[dot];
  }
  return { heightSpread, slopeScale: Math.sqrt(slopeSquares / DOTS) * SLOPE_RANGE };
}

/** Smooth random values at four sizes that wrap at the tile's edge; they bend and thin the net of lines. */
function createBlotches(random: Random): (u: number, v: number) => number {
  const layers = BLOTCHES.map(({ cells, weight }) => ({
    cells,
    weight,
    noiseAt: createWrappingNoise(random, cells),
  }));
  // u and v are in tiles.
  return (u, v) => {
    let sum = 0;
    for (const { cells, weight, noiseAt } of layers) sum += weight * noiseAt(u * cells, v * cells);
    return sum;
  };
}

/** One random point in each cell of a square grid, as x, y pairs. */
function scatterPoints(random: Random, cells: number): Float32Array {
  const points = new Float32Array(cells * cells * 2);
  for (let i = 0; i < points.length; i++) points[i] = random();
  return points;
}

/** How close a point is to a border between cells scattered over the tile (1 = on a border). u and v are in cells. */
function distanceToBorder(points: Float32Array, cells: number, u: number, v: number): number {
  const column = Math.floor(u);
  const row = Math.floor(v);
  let nearest = 9;
  let secondNearest = 9;
  for (let down = -1; down <= 1; down++) {
    for (let across = -1; across <= 1; across++) {
      const index = (wrap(row + down, cells) * cells + wrap(column + across, cells)) * 2;
      const dx = column + across + points[index] - u;
      const dy = row + down + points[index + 1] - v;
      const squared = dx * dx + dy * dy;
      if (squared < nearest) {
        secondNearest = nearest;
        nearest = squared;
      } else if (squared < secondNearest) {
        secondNearest = squared;
      }
    }
  }
  return Math.sqrt(secondNearest) - Math.sqrt(nearest);
}

/**
 * The detail texture: one small repeating picture that the sea, the sea floor, the rocks and the coral read
 * several times over, each time at a different size and angle and drifting its own way, so that no repeat ever shows.
 *   red, green   the slope of a field of small waves (which way the surface tilts)
 *   blue         soft blotches (gusts on the water, foam thinning out): the height of those small waves
 *   alpha        a net of thin lines: foam lace on the surface, the net of light on the sea floor
 *
 * It is filtered plainly: blurred with distance alike along the view and across it, so far water
 * and the net of light far off are a little soft. Kept sharp across the view at a low angle
 * (anisotropy 4, as it was until 18 November 2026) it looked much the same on Ryan's phone and
 * cost it nothing that could be read; plain is the cheaper of the two wherever there is a cost.
 */
export function createDetailTexture(): DataTexture {
  const random = randomFrom(SEED);
  const waves = createSmallWaves(random, WAVES, SIZE);
  const { heightSpread, slopeScale } = sharpenCrests(waves);
  const blotches = createBlotches(random);
  const coarsePoints = scatterPoints(random, COARSE_NET_CELLS);
  const finePoints = scatterPoints(random, FINE_NET_CELLS);

  const pixels = new Uint8Array(DOTS * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dot = y * SIZE + x;
      const u = x / SIZE;
      const v = y / SIZE;
      const blotch = blotches(u, v);
      const bendAcross = blotches(u + 0.37, v + 0.11) - 0.5;
      const bendDown = blotches(u + 0.71, v + 0.53) - 0.5;
      const coarseBorder = distanceToBorder(
        coarsePoints,
        COARSE_NET_CELLS,
        u * COARSE_NET_CELLS + bendAcross * 1.5,
        v * COARSE_NET_CELLS + bendDown * 1.5,
      );
      const fineBorder = distanceToBorder(
        finePoints,
        FINE_NET_CELLS,
        u * FINE_NET_CELLS + bendAcross * 3,
        v * FINE_NET_CELLS + bendDown * 3,
      );
      const net = Math.max(1 - coarseBorder / 0.5, (1 - fineBorder / 0.55) * (0.62 + 0.5 * blotch));
      pixels[dot * 4] = toByte(0.5 + (0.5 * waves.slopeAcross[dot]) / slopeScale);
      pixels[dot * 4 + 1] = toByte(0.5 + (0.5 * waves.slopeDown[dot]) / slopeScale);
      pixels[dot * 4 + 2] = toByte(0.5 + waves.height[dot] / (heightSpread * 5));
      pixels[dot * 4 + 3] = toByte(net);
    }
  }

  return repeatingPicture(pixels, SIZE);
}
