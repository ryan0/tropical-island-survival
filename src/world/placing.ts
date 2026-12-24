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
