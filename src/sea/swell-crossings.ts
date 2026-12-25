import {
  breakDepth0,
  breakDepth1,
  breakDepth2,
  breakDepth3,
  swellSpeed,
} from 'virtual:wave-timing';
import { lengthOfSides } from '../core/maths';
import { seaConfig } from './sea-config';
import { averageOver, METRES_A_DOT, size } from './sea-floor-dots';
import { UNREACHED } from './swell-arrival';

// How long ago a swell first crossed water of four depths on its way to each spot: the clock that a wave's
// breaking runs by.
//
// What is carried along a ray is the moment of its crossing, which is the same all the way along
// it: carrying the seconds since would add up a little error at every dot, differently on
// neighbouring rays.

const { crossingsEvened, longestKept, whiteSpreads } = seaConfig.floorPicture;
// A wave breaks where the water is about as shallow as the wave is high: small waves at the first
// of these depths, set waves at the last (wave-timing/timing.glsl, which reads between them).
const breakDepths = [breakDepth0(), breakDepth1(), breakDepth2(), breakDepth3()];
const LEVELS = breakDepths.length;
/** The moment of a crossing that has not come, so far. */
const NOT_YET = -1e6;
// A ray is followed this many dots at a time when a crossing is carried along it.
const DOTS_A_STEP = 1.5;

/** The way the swell travels at each dot, as a step of DOTS_A_STEP dots. */
interface Rays {
  readonly stepColumns: Float32Array;
  readonly stepRows: Float32Array;
}

/** A swell on its way over the floor. */
interface SwellOverFloor {
  readonly depth: Float32Array;
  readonly arrival: Float32Array;
  readonly rays: Rays;
  /** The dots in the order the swell reaches them. */
  readonly order: Uint32Array;
}

function raysOf(arrival: Float32Array): Rays {
  const last = size - 1;
  const stepColumns = new Float32Array(size * size);
  const stepRows = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const at = row * size + column;
      const alongRow = arrival[at + (column < last ? 1 : 0)] - arrival[at - (column > 0 ? 1 : 0)];
      const alongColumn =
        arrival[at + (row < last ? size : 0)] - arrival[at - (row > 0 ? size : 0)];
      const length = lengthOfSides(alongRow, alongColumn);
      if (length < 1e-9) continue;
      stepColumns[at] = (alongRow / length) * DOTS_A_STEP;
      stepRows[at] = (alongColumn / length) * DOTS_A_STEP;
    }
  }
  return { stepColumns, stepRows };
}

function inOrderOfArrival(arrival: Float32Array): Uint32Array {
  const order = new Uint32Array(size * size);
  for (let at = 0; at < order.length; at++) order[at] = at;
  order.sort((a, b) => arrival[a] - arrival[b]);
  return order;
}

/** The four dots round a point between dots, each weighed by how near it is. */
function createFourDotsRound() {
  const last = size - 1;
  const corners = new Uint32Array(4);
  const weights = new Float32Array(4);
  function lookRound(column: number, row: number): void {
    const c = Math.max(0, Math.min(last - 1e-3, column));
    const r = Math.max(0, Math.min(last - 1e-3, row));
    const c0 = Math.floor(c);
    const r0 = Math.floor(r);
    const fc = c - c0;
    const fr = r - r0;
    corners[0] = r0 * size + c0;
    corners[1] = corners[0] + 1;
    corners[2] = corners[0] + size;
    corners[3] = corners[2] + 1;
    weights[0] = (1 - fc) * (1 - fr);
    weights[1] = fc * (1 - fr);
    weights[2] = (1 - fc) * fr;
    weights[3] = fc * fr;
  }
  function weighed(values: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < 4; i++) sum += values[corners[i]] * weights[i];
    return sum;
  }
  return { corners, weights, lookRound, weighed };
}

/**
 * Forwards, as the swell travels: a dot behind a crossing takes the crossing's moment from the
 * dots before it. (Of those only the ones that know are counted, and only where the nearest does.)
 */
function carryForwards(
  { depth, arrival, rays: { stepColumns, stepRows }, order }: SwellOverFloor,
  crossedAt: Float32Array,
): void {
  const { corners, weights, lookRound, weighed } = createFourDotsRound();
  for (const at of order) {
    if (arrival[at] >= UNREACHED / 2) continue;
    const column = at % size;
    const row = (at - column) / size;
    lookRound(column - stepColumns[at], row - stepRows[at]);
    const arrivalBefore = Math.min(arrival[at], weighed(arrival));
    const depthBefore = weighed(depth);

    for (let level = 0; level < LEVELS; level++) {
      let known = 0;
      let sum = 0;
      let nearest = 0;
      for (let i = 0; i < 4; i++) {
        const value = crossedAt[corners[i] * LEVELS + level];
        if (weights[i] > weights[nearest]) nearest = i;
        if (value <= NOT_YET / 2) continue;
        known += weights[i];
        sum += value * weights[i];
      }
      const hasCrossedBefore = crossedAt[corners[nearest] * LEVELS + level] > NOT_YET / 2;
      if (hasCrossedBefore && known > 0) {
        crossedAt[at * LEVELS + level] = sum / known;
      } else if (depth[at] <= breakDepths[level]) {
        // It crosses between the dots before and this one: part of the way along.
        const fall = depthBefore - depth[at];
        const share = fall > 1e-6 ? (depthBefore - breakDepths[level]) / fall : 1;
        crossedAt[at * LEVELS + level] =
          arrivalBefore + (arrival[at] - arrivalBefore) * Math.max(0, Math.min(1, share));
      }
    }
  }
}

/** Backwards: a dot ahead of a crossing takes its moment from the dots after it. */
function carryBackwards(
  { rays: { stepColumns, stepRows }, order }: SwellOverFloor,
  crossedAt: Float32Array,
): void {
  const { corners, weights, lookRound } = createFourDotsRound();
  for (let i = order.length - 1; i >= 0; i--) {
    const at = order[i];
    const column = at % size;
    const row = (at - column) / size;
    lookRound(column + stepColumns[at], row + stepRows[at]);

    for (let level = 0; level < LEVELS; level++) {
      const here = at * LEVELS + level;
      if (crossedAt[here] > NOT_YET / 2) continue;

      let known = 0;
      let sum = 0;
      for (let corner = 0; corner < 4; corner++) {
        const value = crossedAt[corners[corner] * LEVELS + level];
        if (value <= NOT_YET / 2 || corners[corner] === at) continue;
        known += weights[corner];
        sum += value * weights[corner];
      }
      if (known > 0) crossedAt[here] = sum / known;
    }
  }
}

/**
 * White water works its way along a crest into the wave beside it. A crossing is carried along each ray by itself, and
 * beside a passage one ray has crossed the reef where the next never will: the wave there was broken seconds ago and
 * not yet broken two metres on, with a wall of water across its crest between the two. So along a crest the seconds
 * since fall away no faster than `whiteSpreads.secondsAMetre`, from no more than `whiteSpreads.from`. (Along a ray they
 * may change as fast as a swell in the shallowest water has them.) Changes `since`.
 */
function spreadAlongCrests(since: Float32Array, { stepColumns, stepRows }: Rays): void {
  const last = size - 1;
  const alongCrest = whiteSpreads.secondsAMetre * METRES_A_DOT;
  const alongRay = (1.1 / swellSpeed(0)) * METRES_A_DOT;
  // Twice through the picture each way: a dot asks the four neighbours that were gone through before it.
  for (const step of [1, -1, 1, -1]) {
    for (let r = 0; r < size; r++) {
      const row = step > 0 ? r : last - r;
      for (let c = 0; c < size; c++) {
        const column = step > 0 ? c : last - c;
        const at = row * size + column;
        const rayColumn = stepColumns[at] / DOTS_A_STEP;
        const rayRow = stepRows[at] / DOTS_A_STEP;
        for (let neighbour = 0; neighbour < 4; neighbour++) {
          const columnOffset = neighbour === 3 ? -step : (neighbour - 1) * step;
          const rowOffset = neighbour === 3 ? 0 : -step;
          const fromColumn = column + columnOffset;
          const fromRow = row + rowOffset;
          if (fromColumn < 0 || fromColumn > last || fromRow < 0 || fromRow > last) continue;
          const from = fromRow * size + fromColumn;
          const fallsBy =
            alongRay * Math.abs(columnOffset * rayColumn + rowOffset * rayRow) +
            alongCrest * Math.abs(columnOffset * rayRow - rowOffset * rayColumn);
          for (let level = 0; level < LEVELS; level++) {
            const spread = Math.min(since[from * LEVELS + level], whiteSpreads.from) - fallsBy;
            if (spread > since[at * LEVELS + level]) since[at * LEVELS + level] = spread;
          }
        }
      }
    }
  }
}

/**
 * For each break depth, the seconds since the swell first crossed water that shallow on its way to
 * each dot: negative where the crossing is still ahead of it, and no more than `longestKept`
 * either way. Four numbers a dot, one for each depth.
 */
export function timesSinceCrossing(depth: Float32Array, arrival: Float32Array): Float32Array {
  const crossedAt = new Float32Array(size * size * LEVELS).fill(NOT_YET);
  const swell = { depth, arrival, rays: raysOf(arrival), order: inOrderOfArrival(arrival) };
  carryForwards(swell, crossedAt);
  carryBackwards(swell, crossedAt);

  // A swell that never crosses the depth is always a long way short of it.
  const since = crossedAt.map((moment, here) => {
    const seconds =
      moment > NOT_YET / 2 ? arrival[Math.floor(here / LEVELS)] - moment : -longestKept;
    return Math.max(-longestKept, Math.min(longestKept, seconds));
  });
  spreadAlongCrests(since, swell.rays);
  // (A crossing is carried along each ray by itself, which leaves neighbouring rays a little out of step: a wave's
  // crest would stand up raggedly along its length, dot by dot.)
  for (let time = 0; time < crossingsEvened.times; time++) {
    averageOver(since, crossingsEvened.dotsEachWay, LEVELS);
  }
  return since;
}
