import type { Triple } from '../../core/maths';
import { cross, distanceBetween, dot, mixed, unit } from '../../core/triples';

// How bark lies on a run of wood (wood-runs.ts).

/** What is left of `way` when none of it goes along `runs`: square to it, and one long. */
function squaredTo(runs: Triple, way: Triple): Triple {
  const along = dot(way, runs);
  return unit([way[0] - along * runs[0], way[1] - along * runs[1], way[2] - along * runs[2]]);
}

/**
 * How the bark lies on a run: at each ring of its nearest shape, how much of the bark's picture
 * the run has taken by there, and the way across it that the picture begins.
 *
 * Every shape of the run wears this one skin, whatever rings it has itself. (Each measured the
 * bark along its own bends, and shorter with fewer of them: where a tree changed shape its bark
 * leapt to another place, all over it, 14 m from the eye.)
 */
export interface LieOfTheBark {
  liesAt: readonly number[];
  taken: readonly number[];
  across: readonly Triple[];
  /** The way the wood runs at each. */
  headings: readonly Triple[];
  /**
   * The way its first ring is lit as if it ran: that of the wood it springs from, and the rings
   * after it by degrees as they run themselves (`LIT_ITS_OWN_WAY_AFTER`).
   */
  litAtFirstAs: Triple;
}

/** How the bark lies at one place on a run: how much of its picture has gone by, the way across the run that the picture begins, and the way the run goes. */
interface BarkAtARing {
  taken: number;
  across: Triple;
  heading: Triple;
}

/** The way across a run that heads `first`, so far round it (radians). */
export function acrossIt(first: Triple, beginsRound: number): Triple {
  const upright: Triple = Math.abs(first[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const aside = unit(cross(first, upright));
  return squaredTo(first, [
    upright[0] * Math.cos(beginsRound) + aside[0] * Math.sin(beginsRound),
    upright[1] * Math.cos(beginsRound) + aside[1] * Math.sin(beginsRound),
    upright[2] * Math.cos(beginsRound) + aside[2] * Math.sin(beginsRound),
  ]);
}

export function lieOfTheBark(
  points: readonly Triple[],
  headings: readonly Triple[],
  liesAt: readonly number[],
  begins: BarkAtARing,
  metresAlong: number,
): LieOfTheBark {
  const across = [begins.across];
  const taken = [begins.taken];
  // Each ring's first corner lies as the last ring's did, as nearly as its own run lets it.
  for (let at = 1; at < points.length; at++) {
    across.push(squaredTo(headings[at], across[at - 1]));
    taken.push(taken[at - 1] + distanceBetween(points[at - 1], points[at]) / metresAlong);
  }
  return { liesAt, taken, across, headings, litAtFirstAs: begins.heading };
}

/** How it lies at one place along the run, for a ring there that faces the way `runs`. */
export function barkWhere(
  { liesAt, taken, across, headings }: LieOfTheBark,
  place: number,
  runs: Triple,
): BarkAtARing {
  let next = 1;
  while (next < liesAt.length - 1 && liesAt[next] < place) next++;
  const share = (place - liesAt[next - 1]) / (liesAt[next] - liesAt[next - 1]);
  return {
    taken: taken[next - 1] + (taken[next] - taken[next - 1]) * share,
    across: squaredTo(runs, mixed(across[next - 1], across[next], share)),
    heading: unit(mixed(headings[next - 1], headings[next], share)),
  };
}
