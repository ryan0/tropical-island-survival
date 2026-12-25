import { FULL_TURN } from '../core/maths';
import { within, type Random, type Range } from '../core/random';
import type { GroundHeight, Point } from './landmarks';

export interface Area {
  x: Range;
  z: Range;
}

export interface Place extends Point {
  height: number;
}

export const ANY_DIRECTION: Range = [0, FULL_TURN];

export function squareAround(centre: Point, reach: number): Area {
  return { x: [centre.x - reach, centre.x + reach], z: [centre.z - reach, centre.z + reach] };
}

/** A spot from so near to so far from another, as likely on any piece of that ground as on the next. */
export function spotBeside(random: Random, { x, z }: Point, [nearest, furthest]: Range): Point {
  const way = within(random, ANY_DIRECTION);
  const away = Math.sqrt(within(random, [nearest * nearest, furthest * furthest]));
  return { x: x + away * Math.cos(way), z: z + away * Math.sin(way) };
}

/** Tries points at random in the area until one suits; null when none of `tries` does. */
export function findPlace(
  random: Random,
  groundHeight: GroundHeight,
  area: Area,
  tries: number,
  suits: (height: number, x: number, z: number) => boolean,
): Place | null {
  for (let i = 0; i < tries; i++) {
    const x = within(random, area.x);
    const z = within(random, area.z);
    const height = groundHeight(x, z);
    if (suits(height, x, z)) return { x, z, height };
  }
  return null;
}

/** As `findPlace`, for something the scene cannot do without. */
export function mustFindPlace(what: string, ...search: Parameters<typeof findPlace>): Place {
  const place = findPlace(...search);
  if (place === null) throw new Error(`nowhere found for ${what}`);
  return place;
}

/** One of several, by chance: each as often as its share of all their shares together. */
export function pickByShare<Kind>(
  random: Random,
  shares: readonly (readonly [Kind, number])[],
): Kind {
  let left = random() * shares.reduce((sum, [, share]) => sum + share, 0);
  for (const [kind, share] of shares) {
    left -= share;
    if (left < 0) return kind;
  }
  return shares[shares.length - 1][0];
}

/** A square of the map: its corner nearest north-west, its middle, and the height of the ground there. */
export interface FloorSquare extends Point {
  middle: Point;
  floor: number;
}

/**
 * The squares of the map, so wide and out to `reach` from the atoll's centre each way, whose ground
 * lies between two heights at their middle.
 */
export function squaresOfFloor(
  groundHeight: GroundHeight,
  reach: number,
  side: number,
  [lowest, highest]: Range,
): FloorSquare[] {
  const squares: FloorSquare[] = [];
  for (let x = -reach; x < reach; x += side) {
    for (let z = -reach; z < reach; z += side) {
      const middle = { x: x + side / 2, z: z + side / 2 };
      const floor = groundHeight(middle.x, middle.z);
      if (floor >= lowest && floor <= highest) squares.push({ x, z, middle, floor });
    }
  }
  return squares;
}

/** Tries so many places to a square metre, at random, in each of some squares of the map. */
export function tryPlacesIn<Square extends Point>(
  squares: readonly Square[],
  side: number,
  triesInASquareMetre: number,
  random: Random,
  tryPlace: (place: Point, square: Square) => void,
): void {
  const triesInASquare = triesInASquareMetre * side * side;
  for (const square of squares) {
    const count = Math.floor(triesInASquare + random());
    for (let tried = 0; tried < count; tried++) {
      tryPlace({ x: square.x + random() * side, z: square.z + random() * side }, square);
    }
  }
}
