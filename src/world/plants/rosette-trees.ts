import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { LeafMass, SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel, type PlantShape } from './plant-shape';
import { growWoodUnder, type Limb, type Wood } from './rosette-wood';

// The trees whose leaves stand in rosettes at their twigs' ends. Each is two models: its frame
// of trunk and limbs, drawn with bark of its own cut from a photograph (plants.ts draws it as a
// part by itself), and its crown, drawn from the leaf atlas: a cup bearing its leaves' picture
// from afar, the leaves themselves near the eye, and wood to every rosette. What a kind of tree
// is, is a `RosetteTree`; the kinds are at the foot of this file.

/** A kind of tree: where its crown's masses of leaves are, and its frame and its crown. */
interface RosetteTree {
  /** Where each of its limbs' masses of leaves is, and its size. */
  limbs: readonly Limb[];
  /** Where each limb's wood ends, inside its mass: the frame's limbs reach there, and the crown's wood springs from there. */
  ends: readonly Triple[];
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
  /**
   * Whether it has a shape for close up, with a twig to every rosette. A crown that hangs to a
   * man's height has; a roof far overhead has its branches only, which are there from afar.
   */
  hasTwigs: boolean;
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

/** Where each limb ends, for a tree of one trunk: inside its mass, so far in towards the trunk (as a share) and so far under the mass's middle. */
function endsOf(limbs: readonly Limb[], inwards: number, below: number): Triple[] {
  return limbs.map(([x, y, z]) => [x * inwards, y - below, z * inwards]);
}

/** How a bark's picture is laid: along the wood once in so many metres. */
interface WoodRuns {
  wood: PlantShape;
  /**
   * A run of wood through `points`, as thick at each as `radii` says, of so many sides, its
   * bark's picture going so many times round it. `leaves` is the way the wood it springs from
   * runs there: its first ring is that wood's, and not its own (which stood a ledge out of the
   * fork's far side).
   */
  run: (
    points: readonly Triple[],
    radii: readonly number[],
    sides: number,
    round: number,
    leaves?: Triple,
  ) => void;
}

/** A shape of wood built of runs, each run's bark beginning where the last's left off, so that no two wear the same stretch. */
function createWoodRuns(metresAlong: number): WoodRuns {
  // (it has no leaves to place: its stream of random numbers is never drawn from)
  const wood = createPlantShape(() => 0.5, { inLeafAtlas: false });
  let along = 0;
  const unit = (from: Triple, to: Triple): Triple => {
    const length = lengthOf(from, to) || 1;
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length];
  };
  return {
    wood,
    run(points, radii, sides, round, leaves) {
      // The way it runs at each point: at a bend, half way between the two stems that meet there.
      const runsAt = points.map((point, at): Triple => {
        if (at === 0 && leaves !== undefined) return leaves;
        const before = at > 0 ? unit(points[at - 1], point) : unit(point, points[at + 1]);
        const after = at + 1 < points.length ? unit(point, points[at + 1]) : before;
        return [before[0] + after[0], before[1] + after[1], before[2] + after[2]];
      });
      for (let at = 0; at + 1 < points.length; at++) {
        const span = lengthOf(points[at], points[at + 1]) / metresAlong;
        wood.addStem({
          from: points[at],
          to: points[at + 1],
          fromRadius: radii[at],
          toRadius: radii[at + 1],
          barkStart: along,
          barkSpan: span,
          barkRound: round,
          sides,
          runs: { atFoot: runsAt[at], atTop: runsAt[at + 1] },
        });
        along += span;
      }
    },
  };
}

/** A tree's trunk and limbs, to be drawn with its bark's own picture. */
function treeWood(tree: RosetteTree): PlantModel {
  const { frame } = tree;
  const { trunk, forks, bark } = frame;
  const { wood, run: runOf } = createWoodRuns(bark.metresAlong);
  const run = (
    points: readonly Triple[],
    radii: readonly number[],
    isLimb: boolean,
    leaves?: Triple,
  ) => {
    runOf(
      points,
      radii,
      isLimb ? bark.limbSides : trunk.sides,
      isLimb ? bark.roundLimb : bark.roundTrunk,
      leaves,
    );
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
    const ends = carried.map((which) => tree.ends[which]);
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
function treeCrown(
  random: Random,
  tree: Pick<RosetteTree, 'limbs' | 'ends' | 'crown'>,
): PlantModel {
  const { crown } = tree;
  const shape = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: crown.hasTwigs });
  const everyRosette: SprigPlace[] = [];
  for (const [at, limb] of tree.limbs.entries()) {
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
    growWoodUnder(shape, rosettes, tree.ends[at], 1, crown.wood);
    everyRosette.push(...rosettes, ...inner);
  }
  return { ...shape.model(), sprigs: everyRosette };
}

// Tree heliotrope, the small tree of every atoll's beach top: a short, thick, leaning trunk
// that forks low into limbs running out nearly level, each ending in a rounded mass of big pale
// rosettes that hangs well down, so that the whole is a dome wider than it is tall. Its leaves
// are its own (heliotrope-leaves.ts).
const HELIOTROPE_LIMBS: readonly Limb[] = [
  [2.5, 3.3, 0.5, 1.45],
  [-2.2, 3.5, -1.0, 1.5],
  [0.4, 3.4, -2.6, 1.4],
  [-0.9, 3.2, 2.4, 1.4],
  [1.5, 3.9, 1.8, 1.25],
  [0.2, 4.4, 0.0, 1.7],
];
const HELIOTROPE: RosetteTree = {
  limbs: HELIOTROPE_LIMBS,
  ends: endsOf(HELIOTROPE_LIMBS, 0.92, 0.25),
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
      // (they do not turn up into their rosettes, as a shrub's do at arm's length; but
      // straight and from one point, seen from underneath, they were an umbrella's spokes)
      twigsTurnUp: false,
      twigsCrook: { by: 0.13, leaveOver: 0.55 },
      branchesFromAfar: true,
    },
    hasTwigs: true,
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

// The broadleaf tree round the home clearing (Cordia, the islanders' carving wood): a small
// spreading tree, wider than tall, on a short trunk that leans and forks at a man's height into
// crooked limbs; a dense round crown whose skirts hang; orange flowers at its shoots' ends. Its
// leaves are its own (cordia-leaves.ts).
const CORDIA_LIMBS: readonly Limb[] = [
  [1.9, 3.3, 0.6, 1.25],
  [-1.7, 3.5, -0.8, 1.3],
  [0.3, 3.4, -1.9, 1.2],
  [0.1, 4.5, 0.2, 1.6],
  [-0.6, 3.2, 1.7, 1.2],
  [1.3, 4.0, -1.0, 1.1],
  [-1.2, 4.2, 0.9, 1.1],
];
const CORDIA: RosetteTree = {
  limbs: CORDIA_LIMBS,
  ends: endsOf(CORDIA_LIMBS, 0.9, 0.3),
  frame: {
    trunk: {
      points: [
        [0.05, -0.9, 0.02],
        [0.05, 0.08, 0.02],
        [0.14, 0.9, 0.08],
      ],
      radii: [0.56, 0.34, 0.25, 0.21],
      sides: 10,
    },
    fork: [0.3, 1.8, 0.12],
    carries: [
      [0, 5],
      [1, 2],
      [4, 6, 3],
    ],
    forksOut: 0.42,
    forksUp: 0.45,
    radii: { first: [0.15, 0.12, 0.1], second: [0.09, 0.06, 0.035] },
    wanders: 0.2,
    forks: { runsOn: 0.9, closesTo: 0.22, beginsInside: 0.45 },
    bark: { roundTrunk: 5, roundLimb: 2, metresAlong: 0.32, limbSides: 6 },
  },
  crown: {
    below: 0,
    tallness: 0.62,
    rosettes: { facesSky: 0.3, hasNoSecondLayer: true, cupped: 0.4, shell: [0.88, 1.03] },
    toALimb: 56,
    ofSize: 1.3,
    size: 0.36,
    reachBelowMiddle: 0.7,
    inner: { share: 0.34, radii: 0.66, tint: [0.8, 0.84, 0.8], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 2 },
      branchGroups: 3,
      forksAt: { branch: 0.4, twig: 0.72 },
      thick: { stem: 0.03, branch: 0.018, twig: 0.009, tip: 0.006 },
      // (grey, as its twigs are)
      shade: [0.62, 0.7, 0.86],
      rootedBelow: 0,
      footInwards: 0,
      twigsTurnUp: false,
      // (its twigs are grey and crooked, bare but at their ends)
      twigsCrook: { by: 0.16, leaveOver: 0.6 },
      branchesFromAfar: true,
    },
    hasTwigs: true,
  },
};

/** The broadleaf tree's crown; `broadleafTreeWood` is its trunk and limbs. */
export function broadleafTree(random: Random): PlantModel {
  return treeCrown(random, CORDIA);
}

/** The broadleaf tree's trunk and limbs, to be drawn with its bark's own picture. */
export function broadleafTreeWood(): PlantModel {
  return treeWood(CORDIA);
}

// The grove tree of the islet's middle (Pisonia): two or three pale, smooth, crooked stems from
// one foot, standing on a platform of roots, each forking into limbs that bow as they rise; and
// a thin roof of large soft leaves far overhead that closes with its neighbours', with nothing
// under it but trunks and its own litter. Its leaves are its own (pisonia-leaves.ts).
const GROVE_LIMBS: readonly Limb[] = [
  [3.2, 9.6, 0.8, 2.5],
  [-2.9, 10.0, -1.5, 2.6],
  [0.6, 9.8, -3.4, 2.4],
  [-1.2, 9.4, 3.2, 2.4],
  [2.2, 11.0, 2.6, 2.2],
  [0.0, 11.9, 0.0, 2.9],
];
// Where each stem leaves the ground, the knee it bends at, the fork it ends in, how thick it is
// at its foot, and which limbs it carries.
const GROVE_STEMS: readonly {
  foot: Triple;
  knee: Triple;
  fork: Triple;
  radius: number;
  limbs: readonly number[];
}[] = [
  {
    foot: [0.25, 0.1, 0.1],
    knee: [0.75, 2.6, 0.5],
    fork: [0.5, 5.4, 0.2],
    radius: 0.5,
    limbs: [0, 4, 5],
  },
  {
    foot: [-0.3, 0.1, -0.25],
    knee: [-1.1, 2.2, -0.9],
    fork: [-1.0, 4.4, -1.5],
    radius: 0.38,
    limbs: [1, 2],
  },
  {
    foot: [-0.15, 0.1, 0.4],
    knee: [-0.5, 1.9, 1.3],
    fork: [-0.9, 3.9, 1.7],
    radius: 0.3,
    limbs: [3],
  },
];
const GROVE_WOOD = {
  // A stem is so thick, as shares of its thickness at the foot: under the ground, where it
  // enters it, at its knee and at its fork; it stands so far under the ground.
  stem: { thick: [1.75, 1.35, 0.86, 0.66], underGround: 1, sides: 10, round: 7 },
  // A limb goes out and up in three reaches, bowing a little to one side on the way (a straight
  // one is a candlestick's): so thick at each, as shares of its stem's foot, and at its end.
  limb: { thick: [0.5, 0.38, 0.25], atEnd: 0.06, sides: 6, round: 3, bows: 0.35 },
  // Roots run out over the ground from its foot and dive, as a real one stands on a platform of
  // them: so many, each reaching so far, so thick along it.
  roots: { count: 7, reach: [1.6, 0.6], thick: [0.2, 0.13, 0.05], sides: 5, round: 2 },
  forks: { runsOn: 0.9, closesTo: 0.22, beginsInside: 0.45 },
  metresAlong: 0.42,
};

/** The stem that carries a limb, and where the limb's reaches and its end are. */
function groveLimb(which: number): { stem: (typeof GROVE_STEMS)[number]; points: Triple[] } {
  const stem = GROVE_STEMS.find(({ limbs }) => limbs.includes(which));
  if (stem === undefined) throw new Error(`no stem of the grove tree carries limb ${which}`);
  const [x, y, z] = GROVE_LIMBS[which];
  const { fork } = stem;
  const rise = y - fork[1];
  const outX = x - fork[0];
  const outZ = z - fork[2];
  const bow = (which % 2 === 0 ? 1 : -1) * GROVE_WOOD.limb.bows;
  return {
    stem,
    points: [
      [
        fork[0] + outX * 0.3 - outZ * 0.06 * bow,
        fork[1] + rise * 0.3,
        fork[2] + outZ * 0.3 + outX * 0.06 * bow,
      ],
      [
        fork[0] + outX * 0.62 + outZ * 0.1 * bow,
        fork[1] + rise * 0.68,
        fork[2] + outZ * 0.62 - outX * 0.1 * bow,
      ],
      [fork[0] + outX * 0.92, y - 0.5, fork[2] + outZ * 0.92],
    ],
  };
}

const GROVE: Pick<RosetteTree, 'limbs' | 'ends' | 'crown'> = {
  limbs: GROVE_LIMBS,
  ends: GROVE_LIMBS.map((_, which) => groveLimb(which).points[2]),
  crown: {
    below: 0,
    tallness: 0.55,
    rosettes: { facesSky: 0.25, hasNoSecondLayer: true, cupped: 0.45, shell: [0.86, 1.04] },
    // (large sprays, and enough to close the roof: with fewer it was stars on blue sky, where
    // a real one is a closed green ceiling)
    toALimb: 96,
    ofSize: 2.5,
    size: 0.6,
    reachBelowMiddle: 0.55,
    inner: { share: 0.4, radii: 0.7, tint: [0.86, 0.9, 0.86], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 2 },
      branchGroups: 3,
      forksAt: { branch: 0.4, twig: 0.72 },
      thick: { stem: 0.07, branch: 0.04, twig: 0.015, tip: 0.01 },
      // (pale, as its bark is)
      shade: [1.12, 1.17, 1.28],
      rootedBelow: 0,
      footInwards: 0,
      twigsTurnUp: false,
      branchesFromAfar: true,
    },
    hasTwigs: false,
  },
};

/** The grove tree's roof of leaves; `groveTreeWood` is its stems, limbs and roots. */
export function groveTree(random: Random): PlantModel {
  return treeCrown(random, GROVE);
}

/** The grove tree's stems, limbs and roots, to be drawn with its bark's own picture. */
export function groveTreeWood(): PlantModel {
  const { stem: stems, limb: limbs, roots, forks } = GROVE_WOOD;
  const { wood, run } = createWoodRuns(GROVE_WOOD.metresAlong);
  for (let root = 0; root < roots.count; root++) {
    const angle = (root / roots.count) * FULL_TURN + 0.4;
    const reach = roots.reach[0] + roots.reach[1] * Math.sin(root * 2.3);
    const along = (share: number, height: number): Triple => [
      Math.cos(angle) * reach * share,
      height,
      Math.sin(angle) * reach * share,
    ];
    // (it begins inside the foot, low, and lies along the ground: begun outside and higher, its
    // cut end showed between the stems, and it stood out of the ground like a peg)
    run(
      [along(0.06, 0.2), along(0.45, 0.07), along(1, -0.3)],
      roots.thick,
      roots.sides,
      roots.round,
    );
  }
  for (const { foot, knee, fork, radius } of GROVE_STEMS) {
    const atFork = radius * stems.thick[3];
    run(
      [
        [foot[0], foot[1] - stems.underGround, foot[2]],
        foot,
        knee,
        fork,
        pastIt(knee, fork, atFork * forks.runsOn),
      ],
      [...stems.thick.map((share) => radius * share), atFork * forks.closesTo],
      stems.sides,
      stems.round,
    );
  }
  for (const which of GROVE_LIMBS.keys()) {
    const { stem, points } = groveLimb(which);
    const atFork = stem.radius * stems.thick[3];
    run(
      [pastIt(stem.knee, stem.fork, -atFork * forks.beginsInside), ...points],
      [...limbs.thick.map((share) => stem.radius * share), limbs.atEnd],
      limbs.sides,
      limbs.round,
      way(stem.knee, stem.fork),
    );
  }
  return wood.model();
}
