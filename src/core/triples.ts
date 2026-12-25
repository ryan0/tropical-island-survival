import { lengthOfSides, mix, type Triple } from './maths';

// Points, ways and colours as three numbers, for what is built corner by corner without three.js.

/** The way from one point to another, as long as they are apart. */
export const wayFrom = (from: Triple, to: Triple): Triple => [
  to[0] - from[0],
  to[1] - from[1],
  to[2] - from[2],
];

export const distanceBetween = (a: Triple, b: Triple): number =>
  lengthOfSides(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** The same way, one long; and none at all for no way. */
export function unit([x, y, z]: Triple): Triple {
  const length = lengthOfSides(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

export const dot = (a: Triple, b: Triple): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The way square to both. */
export const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** What is left of `way` when none of it goes along `runs`: square to it, and one long. */
export function squaredTo(runs: Triple, way: Triple): Triple {
  const along = dot(way, runs);
  return unit([way[0] - along * runs[0], way[1] - along * runs[1], way[2] - along * runs[2]]);
}

/** That share of the way from one to the other, a point or a colour. */
export const mixed = (from: Triple, to: Triple, share: number): Triple => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
  mix(from[2], to[2], share),
];

export const times = ([a, b, c]: Triple, by: number): Triple => [a * by, b * by, c * by];

/** The place so far from another, along a way of any length. */
export function towards(from: Triple, [x, y, z]: Triple, distance: number): Triple {
  const length = lengthOfSides(x, y, z);
  return [
    from[0] + (x / length) * distance,
    from[1] + (y / length) * distance,
    from[2] + (z / length) * distance,
  ];
}
