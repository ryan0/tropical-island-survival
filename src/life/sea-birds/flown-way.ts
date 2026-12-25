import type { Triple } from '../../core/maths';

/** A curve flown from one place and speed to another. */
export interface Way {
  seconds: number;
  from: Triple;
  leaves: Triple;
  to: Triple;
  arrives: Triple;
}

/** Where along x, y or z (0, 1 or 2) the bird is once it has flown a share of its way. */
export function along(way: Way, axis: 0 | 1 | 2, share: number): number {
  const squared = share * share;
  const cubed = squared * share;
  return (
    way.from[axis] * (2 * cubed - 3 * squared + 1) +
    way.leaves[axis] * way.seconds * (cubed - 2 * squared + share) +
    way.to[axis] * (3 * squared - 2 * cubed) +
    way.arrives[axis] * way.seconds * (cubed - squared)
  );
}
