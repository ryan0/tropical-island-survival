import { FULL_TURN, smoothstep } from '../../core/maths';
import type { Random } from '../../core/random';
import type { IslandShape } from '../island-shape';
import type { Point } from '../landmarks';
import { rocksConfig } from './rocks-config';

// Where on the island's shores rock lies: which directions are rocky, and how far out a beach is.
// A direction is the angle from the atoll's middle (radians).

export type Shore = 'ocean' | 'lagoon';

/**
 * Where a shore's beach is looked for, in metres further from the atoll's middle than its
 * shoreline: in from the sea, or up out of the lagoon.
 */
const BEACH_SEARCH: Record<Shore, { from: number; to: number }> = {
  ocean: { from: 10, to: -18 },
  lagoon: { from: -14, to: 16 },
};
const BEACH_SEARCH_STEP = 0.2;

/** Directions with more of the pass than this are left bare. */
const MOST_PASS_GAP = 0.02;
/** A clean stretch takes about one in twenty-five of the directions offered to it. */
const CLEAN_STRETCH_TAKES = 0.04;
const TRIES_PER_BEARING = 7;
/** A reach is fully rocky within this share of its half-width, fading to clean beach by this. */
const REACH_FULL_WITHIN = 0.6;
const REACH_FADES_BY = 1.3;

/** The place so far out in a direction, from the atoll's middle or from another place. */
export function placeOut(direction: number, distance: number, from: Point = { x: 0, z: 0 }): Point {
  return { x: from.x + Math.cos(direction) * distance, z: from.z + Math.sin(direction) * distance };
}

/** How far from the atoll's middle the beach is `height` above the sea, coming to it out of the water. */
export function beachDistance(
  island: IslandShape,
  shore: Shore,
  direction: number,
  height: number,
): number | null {
  const cos = Math.cos(direction);
  const sin = Math.sin(direction);
  const inland = shore === 'lagoon' ? island.landWidth(direction) : 0;
  const shoreline = island.radius(direction) - inland;
  const { from, to } = BEACH_SEARCH[shore];
  const end = shoreline + to;
  const step = to > from ? BEACH_SEARCH_STEP : -BEACH_SEARCH_STEP;
  for (let r = shoreline + from; (end - r) * step > 0; r += step) {
    if (island.groundHeight(cos * r, sin * r) >= height) return r;
  }
  return null;
}

/** How far apart two directions are, the short way round. */
function angleBetween(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function isNearAny(direction: number, others: readonly number[], within: number): boolean {
  return others.some((other) => angleBetween(direction, other) < within);
}

/** How rocky the island is in a direction: 0 is clean beach. */
export function rockiness(direction: number): number {
  let rockiest = 0;
  for (const [middle, halfWidth, howRocky] of rocksConfig.reaches) {
    const fade = smoothstep(
      halfWidth * REACH_FULL_WITHIN,
      halfWidth * REACH_FADES_BY,
      angleBetween(direction, middle),
    );
    rockiest = Math.max(rockiest, howRocky * (1 - fade));
  }
  return rockiest;
}

interface BearingChoice {
  count: number;
  /** How far apart they are, at least, from each other and from the directions avoided. */
  apart: number;
  avoiding: readonly number[];
}

/**
 * Up to `count` directions round the atoll that miss the pass, most of them on rocky stretches.
 */
export function bearings(
  { random, island }: { random: Random; island: IslandShape },
  { count, apart, avoiding }: BearingChoice,
): number[] {
  const found: number[] = [];
  for (let tries = 0; found.length < count && tries < count * TRIES_PER_BEARING; tries++) {
    const direction = random() * FULL_TURN;
    if (island.passGap(direction) >= MOST_PASS_GAP) continue;
    const chance = CLEAN_STRETCH_TAKES + (1 - CLEAN_STRETCH_TAKES) * rockiness(direction);
    if (random() >= chance) continue;
    if (isNearAny(direction, avoiding, apart) || isNearAny(direction, found, apart)) continue;
    found.push(direction);
  }
  return found;
}
