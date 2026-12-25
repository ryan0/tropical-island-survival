import type { Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import type { Blade, Look } from './litter-raster';
import { litterTileConfig } from './litter-tile-config';

// What the trees' litter (litter-pieces.ts) and the sea's wrack (wrack-pieces.ts) are made of alike:
// things lying flat, each a blade or a few in the picture's dots.

/** One thing lying in the litter: one blade or a few, all coloured alike. */
export interface LitterPiece {
  /** Its place in the heap: low lies under the others and only in a deep mat, high on top and alone. */
  key: number;
  blades: Blade[];
  look: Look;
}

/** Where a thing lies in the picture, in dots, and which way its length points. */
export interface Placement {
  x: number;
  y: number;
  angle: number;
}

/** A colour between two of a palette's, a little lighter or darker than either. */
export function pickColour(random: Random, palette: readonly Rgb[], shade = 1): Rgb {
  const one = palette[Math.floor(random() * palette.length)];
  const other = palette[Math.floor(random() * palette.length)];
  const share = random();
  const lightness = shade * (1 + litterTileConfig.colours.lightnessSpread * (2 * random() - 1));
  return [
    (one[0] + (other[0] - one[0]) * share) * lightness,
    (one[1] + (other[1] - one[1]) * share) * lightness,
    (one[2] + (other[2] - one[2]) * share) * lightness,
  ];
}

/** One side or the other: -1 or 1. */
export function either(random: Random): number {
  return random() < 0.5 ? -1 : 1;
}

/** How wide a blade is at a share of its length, 0 to 1. */
export type Width = (s: number) => number;

/**
 * A blade `length` dots long from the placement along its angle, `samples` stretches, its middle
 * bowed `bend` of its length to one side, as wide to each side as `left(s)` and `right(s)` say
 * for s from 0 to 1 along it.
 */
export function layBlade(
  place: Placement,
  samples: number,
  length: number,
  bend: number,
  left: Width,
  right: Width,
): Blade {
  const cos = Math.cos(place.angle);
  const sin = Math.sin(place.angle);
  const blade: Blade = { xs: [], ys: [], left: [], right: [] };
  for (let i = 0; i <= samples; i++) {
    const s = i / samples;
    const along = s * length;
    const aside = bend * length * 4 * s * (1 - s);
    blade.xs.push(place.x + along * cos - aside * sin);
    blade.ys.push(place.y + along * sin + aside * cos);
    blade.left.push(left(s));
    blade.right.push(right(s));
  }
  return blade;
}

/** A blade of even width through points given in the placement's own frame. */
export function layLine(
  place: Placement,
  points: readonly (readonly [number, number])[],
  halfWidth: number,
): Blade {
  const cos = Math.cos(place.angle);
  const sin = Math.sin(place.angle);
  return {
    xs: points.map(([u, v]) => place.x + u * cos - v * sin),
    ys: points.map(([u, v]) => place.y + u * sin + v * cos),
    left: points.map(() => halfWidth),
    right: points.map(() => halfWidth),
  };
}
