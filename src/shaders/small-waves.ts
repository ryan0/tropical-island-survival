import { FULL_TURN, lengthOfSides } from '../core/maths';
import type { Random } from '../core/random';

// Small waves as a repeating picture has them: sine waves that each fit it a whole number of times,
// most of them running with the wind.

export interface SmallWavesKind {
  /** How many waves there are. */
  count: number;
  /** How many crests the longest and the shortest have across the picture. */
  crestsAcross: readonly [fewest: number, most: number];
  /**
   * This share of them runs with the wind: its way (radians, 0 across the picture), and up to so far
   * to either side of it. The rest run every way.
   */
  withTheWind: { share: number; way: number; upToAside: number };
  /** A wave's height falls off as this power of its crests: the short ones are low. */
  heightFallsOff: number;
}

/** What they come to at each dot, row by row. */
export interface SmallWaves {
  height: Float32Array;
  slopeAcross: Float32Array;
  slopeDown: Float32Array;
}

export function createSmallWaves(random: Random, kind: SmallWavesKind, side: number): SmallWaves {
  const [fewestCrests, mostCrests] = kind.crestsAcross;
  const { share, way, upToAside } = kind.withTheWind;
  const height = new Float32Array(side * side);
  const slopeAcross = new Float32Array(side * side);
  const slopeDown = new Float32Array(side * side);
  const cosineAcross = new Float32Array(side);
  const sineAcross = new Float32Array(side);
  const cosineDown = new Float32Array(side);
  const sineDown = new Float32Array(side);

  for (let wave = 0; wave < kind.count; wave++) {
    const crests = fewestCrests * Math.pow(mostCrests / fewestCrests, random());
    const direction =
      random() < share ? way + (random() * 2 - 1) * upToAside : random() * FULL_TURN;
    let countAcross = Math.round(crests * Math.cos(direction));
    const countDown = Math.round(crests * Math.sin(direction));
    if (!countAcross && !countDown) countAcross = fewestCrests;
    const amplitude = Math.pow(lengthOfSides(countAcross, countDown), -kind.heightFallsOff);
    const phase = random() * FULL_TURN;

    for (let i = 0; i < side; i++) {
      cosineAcross[i] = Math.cos((FULL_TURN * countAcross * i) / side + phase);
      sineAcross[i] = Math.sin((FULL_TURN * countAcross * i) / side + phase);
      cosineDown[i] = Math.cos((FULL_TURN * countDown * i) / side);
      sineDown[i] = Math.sin((FULL_TURN * countDown * i) / side);
    }
    for (let y = 0; y < side; y++) {
      for (let x = 0, dot = y * side; x < side; x++, dot++) {
        const cosine = cosineAcross[x] * cosineDown[y] - sineAcross[x] * sineDown[y];
        const sine = sineAcross[x] * cosineDown[y] + cosineAcross[x] * sineDown[y];
        height[dot] += amplitude * cosine;
        slopeAcross[dot] -= amplitude * countAcross * sine;
        slopeDown[dot] -= amplitude * countDown * sine;
      }
    }
  }
  return { height, slopeAcross, slopeDown };
}
