import { lengthOfSides, mix, type Triple } from '../core/maths';

// Small sums on three numbers at once: a place or a way (x, y, z), or a colour (red, green, blue).

export function times([a, b, c]: Triple, by: number): Triple {
  return [a * by, b * by, c * by];
}

/** `share` of the way from one to the other. */
export function between(from: Triple, to: Triple, share: number): Triple {
  return [mix(from[0], to[0], share), mix(from[1], to[1], share), mix(from[2], to[2], share)];
}

/** The place so far from another, along a way of any length. */
export function towards(from: Triple, [x, y, z]: Triple, distance: number): Triple {
  const length = lengthOfSides(x, y, z);
  return [
    from[0] + (x / length) * distance,
    from[1] + (y / length) * distance,
    from[2] + (z / length) * distance,
  ];
}
