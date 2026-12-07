import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { LeafMass, SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel } from './plant-shape';
import { growWoodUnder, type Limb, type Wood } from './rosette-wood';

// The trees whose leaves stand in rosettes at their twigs' ends. Each is two models: its frame
// of trunk and limbs, drawn with bark of its own cut from a photograph (plants.ts draws it as a
// part by itself), and its crown, drawn from the leaf atlas: a cup bearing its leaves' picture
// from afar, the leaves themselves near the eye, and wood to every rosette. What a kind of tree
// is, is a `RosetteTree`; the kinds are at the foot of this file.

/** A kind of tree: where its crown's masses of leaves are, and its frame and its crown. */
interface RosetteTree {
  /** Where each of its limbs ends, and the size of the mass of leaves it carries. */
  limbs: readonly Limb[];
  /** A limb ends inside its mass: so far in towards the trunk, as a share, and so far under the mass's middle. */
  limbEnds: { inwards: number; below: number };
  frame: TreeFrame;
  crown: TreeCrown;
}

/**
 * A tree's frame. Its trunk runs from well under the ground (planted on a slope or tilted, a
 * trunk that ended a hand under it showed its cut end on the downhill side) up to its fork: wide
 * where it enters the ground, as a trunk's root collar is. From the fork so many limbs wander
 * out, each to a fork of its own, and from there lesser limbs go on, crooked, to the ends that
 * carry the crown's masses. (A trunk and straight limbs fanned from one point was "a candelabra".)
 */
interface TreeFrame {
  /** Where the trunk is at each point below its fork, and how thick at each and at the fork. */
  trunk: { points: readonly Triple[]; radii: readonly number[]; sides: number };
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
   * what springs from it begins a little way back inside it: so that no open end shows between
   * the limbs ("gaps where the branches meet": Ryan, 7 December 2026). As shares of the thickness
   * of the wood that forks.
   */
  forks: { runsOn: number; closesTo: number; beginsInside: number };
  /** Its bark's picture goes round the trunk so many times and round a limb so many, and along them once in so many metres. */
  bark: { roundTrunk: number; roundLimb: number; metresAlong: number; limbSides: number };
}

/** A tree's crown: a mass of rosettes at each limb's end. */
interface TreeCrown {
  /** A mass's middle is so far under its limb's own height, and it is so tall for its reach. */
  below: number;
  tallness: number;
  /** How its rosettes are set and stand (leaf-masses.ts). */
  rosettes: Pick<LeafMass, 'facesSky' | 'hasNoSecondLayer' | 'cupped' | 'shell'>;
  /** A limb's end carries so many rosettes for a mass of the size given, each so large, down to so far below its middle. */
  toALimb: number;
  ofSize: number;
  size: number;
  reachBelowMiddle: number;
  /**
   * An inner, darker shell of a few more keeps the sky from showing through the crown: this
   * share as many, at this share of the reach, tinted so, and reaching so far down.
   */
  inner: { share: number; radii: number; tint: Triple; reachBelowMiddle: number };
  wood: Wood;
}

const lengthOf = (from: Triple, to: Triple) =>
  Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);

const way = (from: Triple, to: Triple): Triple => [
  to[0] - from[0],
  to[1] - from[1],
  to[2] - from[2],
];

/** The point so far from `from`, the way wood runs from `towards` to `from` (or back along it, for a distance under 0). */
function pastIt(towards: Triple, from: Triple, distance: number): Triple {
  const length = lengthOf(towards, from) || 1;
  return [
    from[0] + ((from[0] - towards[0]) / length) * distance,
    from[1] + ((from[1] - towards[1]) / length) * distance,
    from[2] + ((from[2] - towards[2]) / length) * distance,
  ];
}

/** Where a limb ends, for the limb whose mass of leaves is at `x, y, z`: inside the mass, under its middle. */
function limbEnd({ limbEnds }: RosetteTree, [x, y, z]: Limb): Triple {
  return [x * limbEnds.inwards, y - limbEnds.below, z * limbEnds.inwards];
}

/** A tree's trunk and limbs, to be drawn with its bark's own picture. */
function treeWood(tree: RosetteTree): PlantModel {
  // (it has no leaves to place: its stream of random numbers is never drawn from)
  const wood = createPlantShape(() => 0.5, { inLeafAtlas: false });
  const { frame } = tree;
  const { trunk, forks, bark } = frame;
  let along = 0;
  // A run of wood through `points`, as thick at each as `radii` says. `leaves` is the way the
  // wood it springs from runs there: its first ring is that wood's, and not its own (which
  // stood a ledge out of the fork's far side).
  const run = (
    points: readonly Triple[],
    radii: readonly number[],
    isLimb: boolean,
    leaves?: Triple,
  ) => {
    const unit = (from: Triple, to: Triple): Triple => {
      const length = lengthOf(from, to) || 1;
      return [(to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length];
    };
    // The way it runs at each point: at a bend, half way between the two stems that meet there.
    const runsAt = points.map((point, at): Triple => {
      if (at === 0 && leaves !== undefined) return leaves;
      const before = at > 0 ? unit(points[at - 1], point) : unit(point, points[at + 1]);
      const after = at + 1 < points.length ? unit(point, points[at + 1]) : before;
      return [before[0] + after[0], before[1] + after[1], before[2] + after[2]];
    });
    for (let at = 0; at + 1 < points.length; at++) {
      const span = lengthOf(points[at], points[at + 1]) / bark.metresAlong;
      wood.addStem({
        from: points[at],
        to: points[at + 1],
        fromRadius: radii[at],
        toRadius: radii[at + 1],
        barkStart: along,
        barkSpan: span,
        barkRound: isLimb ? bark.roundLimb : bark.roundTrunk,
        sides: isLimb ? bark.limbSides : trunk.sides,
        runs: { atFoot: runsAt[at], atTop: runsAt[at + 1] },
      });
      along += span;
    }
  };
  const trunkAtFork = trunk.radii[trunk.radii.length - 1];
  const belowFork = trunk.points[trunk.points.length - 1];
  run(
    [...trunk.points, frame.fork, pastIt(belowFork, frame.fork, trunkAtFork * forks.runsOn)],
    [...trunk.radii, trunkAtFork * forks.closesTo],
    false,
  );
  // A limb's bend: part way along it, stood off to one side and up, by a turn of its own.
  const bend = (from: Triple, to: Triple, partWay: number, turn: number): Triple => {
    const [dx, , dz] = way(from, to);
    const level = Math.hypot(dx, dz) || 1;
    const aside = Math.sin(turn) * frame.wanders;
    return [
      from[0] + dx * partWay + (-dz / level) * aside,
      from[1] + (to[1] - from[1]) * partWay + Math.abs(Math.cos(turn)) * frame.wanders,
      from[2] + dz * partWay + (dx / level) * aside,
    ];
  };
  const trunksWay = way(belowFork, frame.fork);
  frame.carries.forEach((carried, limb) => {
    const ends = carried.map((which) => limbEnd(tree, tree.limbs[which]));
    const between: Triple = [0, 1, 2].map(
      (axis) => ends.reduce((sum, end) => sum + end[axis], 0) / ends.length,
    ) as [number, number, number];
    const fork: Triple = [
      frame.fork[0] + (between[0] - frame.fork[0]) * frame.forksOut,
      frame.fork[1] + (between[1] - frame.fork[1]) * frame.forksUp,
      frame.fork[2] + (between[2] - frame.fork[2]) * frame.forksOut,
    ];
    // (each limb's bark begins where the last's left off, so that no two wear the same stretch)
    const firstBend = bend(frame.fork, fork, 0.5, limb * 2.3 + 0.7);
    const limbAtFork = frame.radii.first[frame.radii.first.length - 1];
    run(
      [
        pastIt(belowFork, frame.fork, -trunkAtFork * forks.beginsInside),
        firstBend,
        fork,
        pastIt(firstBend, fork, limbAtFork * forks.runsOn),
      ],
      [...frame.radii.first, limbAtFork * forks.closesTo],
      true,
      trunksWay,
    );
    ends.forEach((end, which) => {
      const secondBend = bend(fork, end, 0.55, limb * 1.9 + which * 2.6 + 1.4);
      run(
        [pastIt(firstBend, fork, -limbAtFork * forks.beginsInside), secondBend, end],
        frame.radii.second,
        true,
        way(firstBend, fork),
      );
    });
  });
  return wood.model();
}

/** A tree's crown, with the wood that carries each rosette. */
function treeCrown(random: Random, tree: RosetteTree): PlantModel {
  const shape = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  const { crown } = tree;
  const everyRosette: SprigPlace[] = [];
  for (const limb of tree.limbs) {
    const [x, y, z, size] = limb;
    const centre: Triple = [x, y - crown.below, z];
    const count = crown.toALimb * (size / crown.ofSize) ** 2;
    const rosettes = shape.addLeafMass({
      centre,
      radii: [size, size * crown.tallness, size],
      sprigs: Math.round(count),
      sprigSize: crown.size,
      reachBelowMiddle: crown.reachBelowMiddle,
      ...crown.rosettes,
    });
    const inner = shape.addLeafMass({
      centre,
      radii: [
        size * crown.inner.radii,
        size * crown.tallness * crown.inner.radii,
        size * crown.inner.radii,
      ],
      sprigs: Math.round(count * crown.inner.share),
      sprigSize: crown.size,
      reachBelowMiddle: crown.inner.reachBelowMiddle,
      tint: crown.inner.tint,
      ...crown.rosettes,
    });
    // (the inner shell's are behind the outer's and have no twigs of their own)
    growWoodUnder(shape, rosettes, limbEnd(tree, limb), 1, crown.wood);
    everyRosette.push(...rosettes, ...inner);
  }
  return { ...shape.model(), sprigs: everyRosette };
}

// Tree heliotrope, the small tree of every atoll's beach top: a short, thick, leaning trunk
// that forks low into limbs running out nearly level, each ending in a rounded mass of big pale
// rosettes that hangs well down, so that the whole is a dome wider than it is tall. Its leaves
// are its own (heliotrope-leaves.ts).
const HELIOTROPE: RosetteTree = {
  limbs: [
    [2.5, 3.3, 0.5, 1.45],
    [-2.2, 3.5, -1.0, 1.5],
    [0.4, 3.4, -2.6, 1.4],
    [-0.9, 3.2, 2.4, 1.4],
    [1.5, 3.9, 1.8, 1.25],
    [0.2, 4.4, 0.0, 1.7],
  ],
  limbEnds: { inwards: 0.92, below: 0.25 },
  frame: {
    trunk: {
      points: [
        [0.1, -0.9, 0.04],
        [0.1, 0.08, 0.04],
        [0.16, 0.52, 0.07],
      ],
      radii: [0.66, 0.4, 0.3, 0.25],
      sides: 10,
    },
    fork: [0.46, 1.12, 0.2],
    carries: [
      [0, 4],
      [1, 2],
      [3, 5],
    ],
    forksOut: 0.46,
    forksUp: 0.4,
    radii: { first: [0.17, 0.14, 0.11], second: [0.1, 0.07, 0.04] },
    wanders: 0.22,
    forks: { runsOn: 0.9, closesTo: 0.22, beginsInside: 0.45 },
    bark: { roundTrunk: 4, roundLimb: 2, metresAlong: 0.42, limbSides: 6 },
  },
  crown: {
    below: 0.1,
    tallness: 0.56,
    rosettes: { facesSky: 0.3, hasNoSecondLayer: true, cupped: 0.62, shell: [0.88, 1.03] },
    // (enough to close the crown: with fewer, sky showed between them and each was a leaf afloat)
    toALimb: 64,
    ofSize: 1.45,
    size: 0.34,
    reachBelowMiddle: 0.7,
    inner: { share: 0.34, radii: 0.66, tint: [0.8, 0.82, 0.8], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 3 },
      branchGroups: 3,
      forksAt: { branch: 0.4, twig: 0.72 },
      thick: { stem: 0.035, branch: 0.02, twig: 0.009, tip: 0.006 },
      // (the grey of its limbs' bark: a warm brown, its twigs were another tree's)
      shade: [0.6, 0.72, 0.95],
      rootedBelow: 0,
      footInwards: 0,
      // (straight: a crown's twigs are seen from metres below, and their bends cost a tree
      // thousands of triangles)
      twigsTurnUp: false,
      branchesFromAfar: true,
    },
  },
};

/** Tree heliotrope's crown; `treeHeliotropeWood` is its trunk and limbs. */
export function treeHeliotrope(random: Random): PlantModel {
  return treeCrown(random, HELIOTROPE);
}

/** Tree heliotrope's trunk and limbs, to be drawn with its bark's own picture. */
export function treeHeliotropeWood(): PlantModel {
  return treeWood(HELIOTROPE);
}
