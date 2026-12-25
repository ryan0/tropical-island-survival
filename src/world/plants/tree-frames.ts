import { lengthOfSides, type Triple } from '../../core/maths';
import { distanceBetween, unit, wayFrom } from '../../core/triples';
import { boughFrom, type Bough } from './boughs';
import type { PlantModel } from './plant-shape';
import { createWoodRuns, type Flutes, type WoodItLeaves } from './wood-runs';

// A tree's frame of trunk and limbs, and the runs of wood it is laid in: curved tubes that wear a
// bark of their own picture, closed at every fork. The trees that bear rosettes are built on it
// (rosette-tree.ts), and the pandanus (pandanus-wood.ts).

/**
 * A tree's frame. Its trunk runs from well under the ground (planted on a slope or tilted, a
 * trunk that ended a hand under it showed its cut end on the downhill side) up to its fork: wide
 * where it enters the ground, as a trunk's root collar is. From the fork so many limbs wander
 * out, each to a fork of its own, and from there lesser limbs go on, crooked, to the ends that
 * carry the crown's masses. (A trunk and straight limbs fanned from one point was "a candelabra".)
 */
export interface TreeFrame {
  /** Where the trunk is at each point below its fork, and how thick at each and at the fork. */
  trunk: { points: readonly Triple[]; radii: readonly number[]; sides: number; flutes?: Flutes };
  fork: Triple;
  /** Which of the crown's masses each limb from the trunk's fork carries, by number. */
  carries: readonly (readonly number[])[];
  /** How far out from the trunk's fork towards what it carries, and how far up, a limb's own fork is. */
  forksOut: number;
  forksUp: number;
  /** How thick the limbs are: from the trunk's fork to their own, and from there to their ends. */
  radii: { first: readonly number[]; second: readonly number[] };
  /** How far a limb's bend stands off the straight line between its ends, in metres. */
  wanders: number;
  /**
   * Where wood forks, the wood below runs on a little past the fork and closes to a point, and
   * what springs from it begins back inside it: so that no open end shows between the limbs
   * ("gaps where the branches meet", 7 December 2026). As shares of the thickness of the
   * wood that forks. A limb begins more than that thickness back, nearly as thick as the wood
   * it leaves, and sets out along it: begun at the fork, thin and at its own angle, it stood
   * out of the trunk's side over a ledge, "like a sleeve".
   */
  forks: { runsOn: number; closesTo: number; beginsInside: number };
  /**
   * Its bark's picture goes so many times round, and along once in so many metres. (As many round
   * a limb as round the trunk, for a limb wears the trunk's bark on: `WoodItLeaves`.)
   */
  bark: { round: number; metresAlong: number; limbSides: number };
}

/** The point so far from `from`, the way wood runs from `towards` to `from` (or back along it, for a distance under 0). */
export function pastIt(towards: Triple, from: Triple, distance: number): Triple {
  const length = distanceBetween(towards, from) || 1;
  return [
    from[0] + ((from[0] - towards[0]) / length) * distance,
    from[1] + ((from[1] - towards[1]) / length) * distance,
    from[2] + ((from[2] - towards[2]) / length) * distance,
  ];
}

/**
 * Where wood that forks at `fork` closes to a point: so far on, the way between what springs from
 * it (`towards`), or straight on from `before` if those go opposite ways. Straight on always,
 * its end stood out between crooked limbs as "a broken-off stump", "a pointed cone in the crotch".
 */
export function closedBetween(
  before: Triple,
  fork: Triple,
  towards: readonly Triple[],
  distance: number,
): Triple {
  const between: [number, number, number] = [0, 0, 0];
  for (const point of towards) {
    const heads = unit(wayFrom(fork, point));
    between[0] += heads[0];
    between[1] += heads[1];
    between[2] += heads[2];
  }
  if (lengthOfSides(...between) < 0.3 * towards.length) return pastIt(before, fork, distance);
  const heads = unit(between);
  return [
    fork[0] + heads[0] * distance,
    fork[1] + heads[1] * distance,
    fork[2] + heads[2] * distance,
  ];
}

/**
 * Wood that forks is whole where its limbs begin inside it, thinned to this share of itself at
 * its fork, and so thick half way from there to its point. The limbs are what shows from where
 * they begin: whole up to its fork, it stood out as a shoulder on the side no limb leaves, and
 * under a limb that turns up as a square heel.
 */
const THINS_INSIDE_ITS_LIMBS = { atItsFork: 0.6, halfWay: 0.42 };

/** The end of wood that forks: where its limbs begin, its fork, and the point it closes to, with how thick it is at each. */
function insideItsLimbs(
  before: Triple,
  fork: Triple,
  towards: readonly Triple[],
  thick: number,
  { runsOn, closesTo, beginsInside }: TreeFrame['forks'],
): { limbsBegin: Triple; points: Triple[]; radii: number[] } {
  const limbsBegin = pastIt(before, fork, -thick * beginsInside);
  const point = closedBetween(before, fork, towards, thick * runsOn);
  const halfWay: Triple = [
    (fork[0] + point[0]) / 2,
    (fork[1] + point[1]) / 2,
    (fork[2] + point[2]) / 2,
  ];
  const { atItsFork, halfWay: thickHalfWay } = THINS_INSIDE_ITS_LIMBS;
  return {
    limbsBegin,
    points: [limbsBegin, fork, halfWay, point],
    radii: [thick, thick * atItsFork, thick * thickHalfWay, thick * closesTo],
  };
}

/**
 * A limb begins a little thinner than the wood it leaves, so that it comes out through that wood's
 * skin by degrees: as thick as it, its first ring stood out all round as a step.
 */
const BEGINS_THINNER = 0.93;

/** How much of a limb's own way is in the way it sets out, beside that of the wood it leaves. */
const SETS_OUT_ITS_OWN_WAY = 0.25;

/** A limb of this length and over wanders by the whole of its frame's `wanders`, a shorter one by its share. */
const A_LIMB_WANDERS_IN_FULL_FROM = 2;

/** Where each limb from the trunk's fork forks again: part of the way to the middle of the ends it carries. */
function limbsForks(frame: TreeFrame, limbEnds: readonly Triple[]): Triple[] {
  return frame.carries.map((carried) => {
    const between = [0, 1, 2].map(
      (axis) => carried.reduce((sum, which) => sum + limbEnds[which][axis], 0) / carried.length,
    );
    return [
      frame.fork[0] + (between[0] - frame.fork[0]) * frame.forksOut,
      frame.fork[1] + (between[1] - frame.fork[1]) * frame.forksUp,
      frame.fork[2] + (between[2] - frame.fork[2]) * frame.forksOut,
    ];
  });
}

/**
 * The boughs of a frame that the wind turns, one to each end: from its limb's fork to that end. The
 * trunk and the limbs from its own fork are too thick to be seen to give.
 */
export function boughsOf(frame: TreeFrame, limbEnds: readonly Triple[]): Bough[] {
  const forks = limbsForks(frame, limbEnds);
  return limbEnds.map((end, which) =>
    boughFrom(forks[frame.carries.findIndex((carried) => carried.includes(which))], end),
  );
}

/** A tree's trunk and limbs, to be drawn with its bark's own picture: `limbEnds` is where each limb ends, by number. */
export function frameWood(frame: TreeFrame, limbEnds: readonly Triple[]): PlantModel {
  const { trunk, forks, bark } = frame;
  const { model, run } = createWoodRuns(bark.metresAlong, trunk.flutes?.narrows !== undefined);
  const limbOf = (
    points: readonly Triple[],
    radii: readonly number[],
    leaves: WoodItLeaves,
    bough?: Bough,
  ) => run({ points, radii, sides: bark.limbSides, barkRound: bark.round, leaves, bough });
  const boughs = boughsOf(frame, limbEnds);
  const trunkAtFork = trunk.radii[trunk.radii.length - 1];
  const belowFork = trunk.points[trunk.points.length - 1];
  // A limb's bend: part way along it, stood off to one side and up, by a turn of its own; by
  // less for a short limb than a long one (by the whole of it, a limb a metre long was a dog's
  // leg, "a square, box-like corner").
  const bend = (from: Triple, to: Triple, partWay: number, turn: number): Triple => {
    const [dx, , dz] = wayFrom(from, to);
    const level = lengthOfSides(dx, dz) || 1;
    const wanders =
      frame.wanders * Math.min(1, distanceBetween(from, to) / A_LIMB_WANDERS_IN_FULL_FROM);
    const aside = Math.sin(turn) * wanders;
    return [
      from[0] + dx * partWay + (-dz / level) * aside,
      from[1] + (to[1] - from[1]) * partWay + Math.abs(Math.cos(turn)) * wanders,
      from[2] + dz * partWay + (dx / level) * aside,
    ];
  };
  // A limb sets out nearly the way the wood it leaves runs: wholly so, a limb that left its
  // parent sideways turned a mitred corner as it came out of it; half its own way, its underside
  // faced the ground from the first, and stood dark over the trunk's rim, "like a collar".
  const setsOut = (parentsWay: Triple, from: Triple, to: Triple): Triple => {
    const along = unit(parentsWay);
    const own = unit(wayFrom(from, to));
    return [
      along[0] + own[0] * SETS_OUT_ITS_OWN_WAY,
      along[1] + own[1] * SETS_OUT_ITS_OWN_WAY,
      along[2] + own[2] * SETS_OUT_ITS_OWN_WAY,
    ];
  };
  // Each limb from the trunk's fork: the ends it carries, its own fork, and its bend on the way.
  const limbs = limbsForks(frame, limbEnds).map((fork, limb) => ({
    ends: frame.carries[limb].map((which) => limbEnds[which]),
    fork,
    firstBend: bend(frame.fork, fork, 0.5, limb * 2.3 + 0.7),
  }));
  const trunksEnd = insideItsLimbs(
    belowFork,
    frame.fork,
    limbs.map(({ firstBend }) => firstBend),
    trunkAtFork,
    forks,
  );
  // (where its limbs begin hardly above its last bend, the bend is left to them: two rings nearer
  // than the wood is thick, each tilted its own way, had a wedge of smeared bark between them)
  const bends =
    trunk.points.length - (distanceBetween(belowFork, trunksEnd.limbsBegin) < trunkAtFork ? 1 : 0);
  const trunksBark = run({
    points: [...trunk.points.slice(0, bends), ...trunksEnd.points],
    radii: [...trunk.radii.slice(0, bends), ...trunksEnd.radii],
    sides: trunk.sides,
    barkRound: bark.round,
    flutes: trunk.flutes,
  });
  const trunksWay = wayFrom(belowFork, frame.fork);
  limbs.forEach(({ ends, fork, firstBend }, limb) => {
    const limbAtFork = frame.radii.first[frame.radii.first.length - 1];
    const secondBends = ends.map((end, which) =>
      bend(fork, end, 0.55, limb * 1.9 + which * 2.6 + 1.4),
    );
    const limbsEnd = insideItsLimbs(firstBend, fork, secondBends, limbAtFork, forks);
    const itsPoints = [trunksEnd.limbsBegin, firstBend, ...limbsEnd.points];
    const limbsBark = limbOf(
      itsPoints,
      [trunkAtFork * BEGINS_THINNER, ...frame.radii.first.slice(1, -1), ...limbsEnd.radii],
      { runs: setsOut(trunksWay, frame.fork, firstBend), bark: trunksBark, at: bends },
    );
    ends.forEach((end, which) => {
      limbOf(
        [limbsEnd.limbsBegin, secondBends[which], end],
        [limbAtFork * BEGINS_THINNER, ...frame.radii.second.slice(1)],
        {
          runs: setsOut(wayFrom(firstBend, fork), fork, secondBends[which]),
          bark: limbsBark,
          at: itsPoints.indexOf(limbsEnd.limbsBegin),
        },
        boughs[frame.carries[limb][which]],
      );
    });
  });
  return model();
}
