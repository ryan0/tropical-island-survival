import { FULL_TURN, type Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import {
  createBladeOutlines,
  leafOf,
  type Blade,
  type BladeOutlines,
  type Leaf,
} from './low-plants-leaves';
import { lowPlantsTileConfig } from './low-plants-tile-config';

// What the growing of every low plant shares: stems and leaves, and a memory of where the tile is
// still bare, for the next plant to grow there.

const { size: SIZE, span, infill } = lowPlantsTileConfig;
export const DOTS_PER_METRE = SIZE / span;
// A stem is walked in steps of this many metres: its gentle bends need no finer.
export const STEP = 0.05;
// Stalks and the creeper's stems are thinner than this in life; drawn thinner, a dot holds only
// part of one, and its rank fades with it.
export const THINNEST_STEM = 1.2;
// How far a blade turns from its stalk, either way, in radians.
export const BLADE_TURN = 0.35;
// How finely the tile is divided to judge where it is still bare.
const CROWDING_CELLS = 64;

/** A stem lying on the ground: a line through `points` (x, y, x, y, ...), in dots. */
export interface Stem {
  points: number[];
  width: number;
  colour: Rgb;
}

/** One plant: what shows or hides together as the threshold on its rank moves. */
export interface Plant {
  /** How far it reaches, which sets its rank: runners highest, infill lowest. */
  reach: number;
  stems: Stem[];
  leaves: Leaf[];
}

export type Point = readonly [x: number, y: number];

/** How much leaf lies about each part of the tile, so that the infill can seek out bare sand. */
interface Crowding {
  add(leaves: readonly Leaf[]): void;
  /** The leaf about a point, over some 14 cm around it. */
  near(x: number, y: number): number;
}

/** What every part of the growing needs. */
export interface Grower {
  random: Random;
  crowding: Crowding;
  outlines: BladeOutlines;
}

function createCrowding(): Crowding {
  const leafInCell = new Float32Array(CROWDING_CELLS * CROWDING_CELLS);
  const cellSize = SIZE / CROWDING_CELLS;
  const cellOf = (x: number, y: number): number => {
    const column = Math.floor(x / cellSize) & (CROWDING_CELLS - 1);
    const row = Math.floor(y / cellSize) & (CROWDING_CELLS - 1);
    return row * CROWDING_CELLS + column;
  };
  return {
    add(leavesAdded) {
      for (const { x, y, angle, length, leftWidth, rightWidth } of leavesAdded) {
        const middleX = x + (Math.cos(angle) * length) / 2;
        const middleY = y + (Math.sin(angle) * length) / 2;
        leafInCell[cellOf(middleX, middleY)] += length * (leftWidth + rightWidth);
      }
    },
    near(x, y) {
      let leaf = 0;
      for (let down = -1; down <= 1; down++) {
        for (let across = -1; across <= 1; across++) {
          leaf += leafInCell[cellOf(x + across * cellSize, y + down * cellSize)];
        }
      }
      return leaf;
    },
  };
}

/** The barest of a few places tried at random: the infill fills gaps without lying on a grid. */
export function barePlace({ random, crowding }: Grower): Point {
  let best: Point = [0, 0];
  let leastLeaf = Infinity;
  for (let attempt = 0; attempt < infill.placesTried; attempt++) {
    const place: Point = [random() * SIZE, random() * SIZE];
    const leaf = crowding.near(place[0], place[1]);
    if (leaf < leastLeaf) {
      best = place;
      leastLeaf = leaf;
    }
  }
  return best;
}

/** Of a few headings tried, the one towards the barest ground a little way off. */
export function bareHeading({ random, crowding }: Grower, [x, y]: Point): number {
  const ahead = infill.lookAhead * DOTS_PER_METRE;
  let best = 0;
  let leastLeaf = Infinity;
  for (let attempt = 0; attempt < infill.headingsTried; attempt++) {
    const heading = random() * FULL_TURN;
    const leaf = crowding.near(x + Math.cos(heading) * ahead, y + Math.sin(heading) * ahead);
    if (leaf < leastLeaf) {
      best = heading;
      leastLeaf = leaf;
    }
  }
  return best;
}

export function createGrower(random: Random): Grower {
  return { random, crowding: createCrowding(), outlines: createBladeOutlines(random) };
}

export function addLeaf(grower: Grower, plant: Plant, blade: Blade): void {
  plant.leaves.push(leafOf(grower.random, grower.outlines, blade));
}
