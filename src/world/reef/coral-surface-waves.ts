import { FULL_TURN, lengthOfSides, mix } from '../../core/maths';
import type { Random } from '../../core/random';
import { coralSurfaceConfig } from './coral-surface-config';

// Smooth patterns for the picture of the corals' surfaces: sums of plane waves, each of which fits
// the picture a whole number of times, so that the pattern goes on over its edges.

const { size: SIZE, span: SPAN, broadSize } = coralSurfaceConfig;
const MASK = SIZE - 1;

/** One whole wave of a cosine and of a sine, in SIZE steps. */
export interface WaveTable {
  cosine: Float32Array;
  sine: Float32Array;
}

/** A plane wave that fits the tile a whole number of times each way, so that the picture wraps. */
export interface Wave {
  across: number;
  down: number;
  /** Where its crests fall, in SIZE-ths of a wave. */
  shift: number;
}

export function createWaveTable(): WaveTable {
  const cosine = new Float32Array(SIZE);
  const sine = new Float32Array(SIZE);
  for (let step = 0; step < SIZE; step++) {
    cosine[step] = Math.cos((FULL_TURN * step) / SIZE);
    sine[step] = Math.sin((FULL_TURN * step) / SIZE);
  }
  return { cosine, sine };
}

/** The wave that fits the tile nearest to the number of waves across it and the direction asked for. */
export function randomWave(random: Random, wavesPerTile: number, direction: number): Wave {
  let across = Math.round(wavesPerTile * Math.cos(direction));
  const down = Math.round(wavesPerTile * Math.sin(direction));
  if (across === 0 && down === 0) across = 1;
  return { across, down, shift: Math.floor(random() * SIZE) };
}

/**
 * Up to `count` different waves between two lengths in metres, chosen at random from every wave of
 * those lengths that fits the tile. Where only a few fit, all of them are taken, in every direction
 * there is, so that the broadest patterns, which have the fewest waves to choose from, lean no way.
 */
function randomWaves(random: Random, count: number, lengths: readonly [number, number]): Wave[] {
  const fewestPerTile = SPAN / lengths[1];
  const mostPerTile = SPAN / lengths[0];
  const reach = Math.floor(mostPerTile);
  const fitting: Wave[] = [];
  // Half the waves: a wave and its reverse are the same wave.
  for (let down = 0; down <= reach; down++) {
    for (let across = down === 0 ? 1 : -reach; across <= reach; across++) {
      const wavesPerTile = lengthOfSides(across, down);
      if (wavesPerTile < fewestPerTile || wavesPerTile > mostPerTile) continue;

      fitting.push({ across, down, shift: 0 });
    }
  }

  const chosen = Math.min(count, fitting.length);
  for (let i = 0; i < chosen; i++) {
    const pick = i + Math.floor(random() * (fitting.length - i));
    [fitting[i], fitting[pick]] = [fitting[pick], fitting[i]];
    fitting[i].shift = Math.floor(random() * SIZE);
  }
  return fitting.slice(0, chosen);
}

/** The waves summed, on a grid `size` dots a side (a power of two no larger than the picture). */
function sumWaves(waves: readonly Wave[], size: number, { cosine }: WaveTable): Float32Array {
  const count = waves.length;
  const dotWidth = SIZE / size;
  const stepAcross = Int32Array.from(waves, (wave) => wave.across * dotWidth);
  const rowStart = new Int32Array(count);
  const field = new Float32Array(size * size);
  for (let y = 0, dot = 0; y < size; y++) {
    for (let i = 0; i < count; i++) rowStart[i] = waves[i].down * dotWidth * y + waves[i].shift;
    for (let x = 0; x < size; x++, dot++) {
      let sum = 0;
      for (let i = 0; i < count; i++) {
        sum += cosine[(rowStart[i] + stepAcross[i] * x) & MASK];
      }
      field[dot] = sum;
    }
  }
  return field;
}

/** Scales a field so that its typical value (the root of its mean square) is 1. */
function normalise(field: Float32Array): Float32Array {
  let squares = 0;
  for (const value of field) squares += value * value;
  const scale = 1 / Math.sqrt(squares / field.length);
  for (let i = 0; i < field.length; i++) field[i] *= scale;
  return field;
}

/** A field on the coarse grid, enlarged to the picture's size by blending between its dots. */
function enlarge(field: Float32Array): Float32Array {
  const shrink = broadSize / SIZE;
  const large = new Float32Array(SIZE * SIZE);
  for (let y = 0, dot = 0; y < SIZE; y++) {
    const top = Math.floor(y * shrink);
    const down = y * shrink - top;
    const upperRow = top * broadSize;
    const lowerRow = ((top + 1) % broadSize) * broadSize;
    for (let x = 0; x < SIZE; x++, dot++) {
      const left = Math.floor(x * shrink);
      const across = x * shrink - left;
      const right = (left + 1) % broadSize;
      const upper = mix(field[upperRow + left], field[upperRow + right], across);
      const lower = mix(field[lowerRow + left], field[lowerRow + right], across);
      large[dot] = mix(upper, lower, down);
    }
  }
  return large;
}

/** Smooth random values, typically -1 to 1, in patches about half the given wave long: worked out on a coarse grid. */
export function smoothField(random: Random, waveLength: number, table: WaveTable): Float32Array {
  const waves = randomWaves(random, 6, [waveLength / 2, waveLength]);
  return enlarge(normalise(sumWaves(waves, broadSize, table)));
}
