import type { Triple } from '../../core/maths';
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
   * ("gaps where the branches meet": Ryan, 7 December 2026). As shares of the thickness of the
   * wood that forks. A limb begins more than that thickness back, nearly as thick as the wood
   * it leaves, and sets out along it: begun at the fork, thin and at its own angle, it stood
   * out of the trunk's side over a ledge, "like a sleeve".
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

/** A trunk's ridges where its roots leave it: so many, the first so far round, standing out by this share of its thickness at each of a run's points. */
interface Flutes {
  count: number;
  turn: number;
  by: readonly number[];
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
    /** For thin wood seen only from near (a root): fewer lengths to a stretch, and none of it from afar. */
    thin?: { lengthsAtMost: number },
    /** For a trunk's foot: its ridges (plant-shape.ts, `flutes`), and how far they stand out at each point. */
    flutes?: Flutes,
  ) => void;
}

// A run is drawn near to as a curve through its points, each stretch between two of them in so
// many lengths: one for every so many of its thicknesses, and no more than so many. (Straight
// from point to point, a limb was "straight tubes broken at kinks".) From afar it is straight.
const A_LENGTH_IS_SO_MANY_THICKNESSES = 0.9;
const LENGTHS_TO_A_STRETCH_AT_MOST = 3;

const unitOf = ([x, y, z]: Triple): Triple => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/**
 * The points of a curve through `points`, and how thick the wood is at each: it passes each
 * point heading from the one before to the one after, and sets out the way `leaves` runs, if
 * that is given (the wood it springs from: so that a limb leaves its trunk as a real one does,
 * along it at first, and swings out).
 */
function alongACurve(
  points: readonly Triple[],
  radii: readonly number[],
  leaves: Triple | undefined,
  lengthsAtMost: number,
  flutedBy: readonly number[],
): { points: Triple[]; radii: number[]; flutedBy: number[] } {
  const last = points.length - 1;
  const heading = (at: number): Triple =>
    at === 0 && leaves !== undefined
      ? unitOf(leaves)
      : unitOf(way(points[Math.max(at - 1, 0)], points[Math.min(at + 1, last)]));
  const curve = { points: [points[0]], radii: [radii[0]], flutedBy: [flutedBy[0] ?? 0] };
  for (let at = 0; at < last; at++) {
    const from = points[at];
    const to = points[at + 1];
    const chord = lengthOf(from, to);
    const thick = radii[at] + radii[at + 1];
    const lengths = Math.max(
      1,
      Math.min(lengthsAtMost, Math.round(chord / (A_LENGTH_IS_SO_MANY_THICKNESSES * thick))),
    );
    const sets = heading(at);
    const arrives = heading(at + 1);
    for (let piece = 1; piece <= lengths; piece++) {
      const t = piece / lengths;
      // (Hermite's curve, its ends' speeds the chord's length: it rounds a bend and overshoots none)
      const h00 = 2 * t * t * t - 3 * t * t + 1;
      const h10 = t * t * t - 2 * t * t + t;
      const h01 = -2 * t * t * t + 3 * t * t;
      const h11 = t * t * t - t * t;
      curve.points.push([
        h00 * from[0] + h10 * chord * sets[0] + h01 * to[0] + h11 * chord * arrives[0],
        h00 * from[1] + h10 * chord * sets[1] + h01 * to[1] + h11 * chord * arrives[1],
        h00 * from[2] + h10 * chord * sets[2] + h01 * to[2] + h11 * chord * arrives[2],
      ]);
      curve.radii.push(radii[at] + (radii[at + 1] - radii[at]) * t);
      const fluted = flutedBy[at] ?? 0;
      curve.flutedBy.push(fluted + ((flutedBy[at + 1] ?? 0) - fluted) * t);
    }
  }
  return curve;
}

/** A shape of wood built of runs, each run's bark beginning where the last's left off, so that no two wear the same stretch. */
function createWoodRuns(metresAlong: number): WoodRuns {
  // (it has no leaves to place: its stream of random numbers is never drawn from)
  const wood = createPlantShape(() => 0.5, { inLeafAtlas: false });
  let along = 0;
  /** Lays a run through the points into some of the wood's shapes; gives back how much of the bark's picture it took. */
  const lay = (
    points: readonly Triple[],
    radii: readonly number[],
    sides: number,
    round: number,
    leaves: Triple | undefined,
    drawnIn: 'the nearer shapes' | 'the simpler shape',
    flutes: Flutes | undefined,
  ): number => {
    // The way it runs at each point: at a bend, half way between the two stems that meet there.
    const runsAt = points.map((point, at): Triple => {
      if (at === 0 && leaves !== undefined) return unitOf(leaves);
      const before =
        at > 0 ? unitOf(way(points[at - 1], point)) : unitOf(way(point, points[at + 1]));
      const after = at + 1 < points.length ? unitOf(way(point, points[at + 1])) : before;
      return unitOf([before[0] + after[0], before[1] + after[1], before[2] + after[2]]);
    });
    // Each ring's first corner lies as the last ring's did, as nearly as its own run lets it.
    const acrossAt: Triple[] = [];
    for (const [at, runs] of runsAt.entries()) {
      const like: Triple =
        at > 0 ? acrossAt[at - 1] : Math.abs(runs[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const alongTheRun = like[0] * runs[0] + like[1] * runs[1] + like[2] * runs[2];
      acrossAt.push(
        unitOf([
          like[0] - alongTheRun * runs[0],
          like[1] - alongTheRun * runs[1],
          like[2] - alongTheRun * runs[2],
        ]),
      );
    }
    let taken = 0;
    for (let at = 0; at + 1 < points.length; at++) {
      const span = lengthOf(points[at], points[at + 1]) / metresAlong;
      wood.addStem({
        from: points[at],
        to: points[at + 1],
        fromRadius: radii[at],
        toRadius: radii[at + 1],
        barkStart: along + taken,
        barkSpan: span,
        barkRound: round,
        sides,
        runs: {
          atFoot: runsAt[at],
          atTop: runsAt[at + 1],
          across: { atFoot: acrossAt[at], atTop: acrossAt[at + 1] },
        },
        flutes:
          flutes === undefined
            ? undefined
            : {
                count: flutes.count,
                turn: flutes.turn,
                atFoot: flutes.by[at] ?? 0,
                atTop: flutes.by[at + 1] ?? 0,
              },
        drawnIn,
      });
      taken += span;
    }
    return taken;
  };
  return {
    wood,
    run(points, radii, sides, round, leaves, thin, flutes) {
      const curve = alongACurve(
        points,
        radii,
        leaves,
        thin?.lengthsAtMost ?? LENGTHS_TO_A_STRETCH_AT_MOST,
        flutes?.by ?? [],
      );
      if (thin === undefined) {
        lay(points, radii, sides, round, leaves, 'the simpler shape', flutes);
      }
      along += lay(
        curve.points,
        curve.radii,
        sides,
        round,
        leaves,
        'the nearer shapes',
        flutes === undefined ? undefined : { ...flutes, by: curve.flutedBy },
      );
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
      undefined,
      isLimb ? undefined : trunk.flutes,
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
      radii: [0.6, 0.36, 0.3, 0.25],
      sides: 10,
      flutes: { count: 4, turn: 0.9, by: [0.8, 0.5, 0.06] },
    },
    fork: [0.46, 1.12, 0.2],
    carries: [
      [0, 4],
      [1, 2],
      [3, 5],
    ],
    forksOut: 0.46,
    forksUp: 0.4,
    radii: { first: [0.2, 0.15, 0.11], second: [0.1, 0.07, 0.04] },
    wanders: 0.22,
    forks: { runsOn: 0.9, closesTo: 0.22, beginsInside: 1.1 },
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
      // (it leans out of the ground one way and swings back: no trunk of it stands upright. And
      // it is nearly as thick at its fork as at a man's knee, its limbs nearly as thick as it.)
      points: [
        [-0.14, -0.9, -0.02],
        [0, 0.08, 0],
        [0.1, 0.38, 0.03],
        [0.3, 0.74, 0.1],
        [0.44, 1.3, 0.05],
      ],
      radii: [0.44, 0.29, 0.235, 0.22, 0.205, 0.2],
      sides: 10,
      // (a flared, knobbly foot)
      flutes: { count: 5, turn: 0.7, by: [0.9, 0.6, 0.12] },
    },
    fork: [0.4, 1.85, -0.1],
    carries: [
      [0, 5],
      [1, 2],
      [4, 6, 3],
    ],
    forksOut: 0.42,
    forksUp: 0.45,
    radii: { first: [0.165, 0.135, 0.11], second: [0.095, 0.07, 0.048] },
    wanders: 0.3,
    forks: { runsOn: 0.9, closesTo: 0.22, beginsInside: 1.1 },
    bark: { roundTrunk: 5, roundLimb: 3, metresAlong: 0.32, limbSides: 6 },
  },
  crown: {
    below: 0,
    tallness: 0.62,
    rosettes: { facesSky: 0.3, hasNoSecondLayer: true, cupped: 0.4, shell: [0.88, 1.03] },
    // (a closed, dense dome: with fewer its twigs showed everywhere against the sky)
    // (and of large sprays: its leaves are a hand's length and more)
    toALimb: 54,
    ofSize: 1.3,
    size: 0.46,
    reachBelowMiddle: 0.7,
    inner: { share: 0.4, radii: 0.66, tint: [0.8, 0.84, 0.8], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 2 },
      branchGroups: 3,
      forksAt: { branch: 0.4, twig: 0.72 },
      // (a finger thick, down to a pencil: thinner, they were hairlines, and the limbs ended
      // bluntly in brooms of them)
      thick: { stem: 0.048, branch: 0.03, twig: 0.015, tip: 0.009 },
      // (a pale grey, as its twigs are: darker, in the crown's shade they were black wires)
      shade: [1.0, 1.06, 1.16],
      rootedBelow: 0,
      footInwards: 0,
      twigsTurnUp: false,
      // (its twigs are grey and crooked, bare but at their ends)
      twigsCrook: { by: 0.22, leaveOver: 0.6 },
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
// (wide enough that a tree's roof meets its neighbours': narrower, each was an umbrella with
// sky round it, and the grove's floor lay in open sun)
const GROVE_LIMBS: readonly Limb[] = [
  [3.8, 9.6, 0.95, 2.75],
  [-3.4, 10.0, -1.8, 2.85],
  [0.7, 9.8, -4.0, 2.65],
  [-1.4, 9.4, 3.8, 2.65],
  [2.6, 11.0, 3.1, 2.4],
  [0.0, 11.9, 0.0, 3.1],
];
// Where each stem leaves the ground, the knee it bends at, the fork it ends in, how thick it is
// at breast height, and which limbs it carries. One is old and thick, the others slender, and
// all wander: a real grove is a thicket of pale stems of every age, none straight.
const GROVE_STEMS: readonly {
  foot: Triple;
  knee: Triple;
  fork: Triple;
  radius: number;
  limbs: readonly number[];
  /** Its foot's ridges: so many, the first so far round. */
  ridges: readonly [count: number, turn: number];
}[] = [
  {
    foot: [0.3, 0.1, 0.1],
    knee: [1.05, 2.6, 0.6],
    fork: [0.5, 5.4, 0.2],
    radius: 0.33,
    limbs: [0, 4, 5],
    ridges: [4, 0.4],
  },
  {
    foot: [-0.4, 0.1, -0.35],
    knee: [-1.3, 2.2, -0.85],
    fork: [-1.0, 4.4, -1.7],
    radius: 0.2,
    limbs: [1, 2],
    ridges: [3, 1.9],
  },
  {
    foot: [-0.25, 0.1, 0.55],
    knee: [-0.4, 1.9, 1.55],
    fork: [-1.0, 3.9, 1.75],
    radius: 0.14,
    limbs: [3],
    ridges: [3, 0.2],
  },
];
const GROVE_WOOD = {
  // A stem is so thick, as shares of its thickness at breast height: under the ground, where
  // it enters it, at its shin, its knee and its fork; its shin is this share of the way from
  // foot to knee; and it stands so far under the ground. Its foot is not round: it stands out
  // in ridges where its roots leave it, by these shares of its thickness at each of those
  // places. (Sheer and round, a stem was a pipe stood on the litter; with roots of their own
  // shapes pegged into it, it stood on claws.)
  stem: {
    thick: [1.9, 1.4, 1.08, 0.94, 0.74],
    ridgedBy: [1.0, 0.6, 0.1],
    shinAt: 0.24,
    underGround: 1,
    // (enough sides that a ridge is rounded: with twelve, each was a spike of two faces)
    sides: 16,
    round: 4,
  },
  // A limb goes out and up in three reaches, bowing a little to one side on the way (a straight
  // one is a candlestick's): so thick at each, as shares of its stem's thickness, and at its end.
  limb: { thick: [0.6, 0.42, 0.27], atEnd: 0.07, sides: 6, round: 2, bows: 0.6 },
  forks: { runsOn: 0.9, closesTo: 0.22, beginsInside: 1.1 },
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
    // (its sprays face the sky, each much as the next: turned every way, the roof from
    // underneath was a chequer of black cards and lime ones)
    rosettes: { facesSky: 0.5, hasNoSecondLayer: true, cupped: 0.45, shell: [0.86, 1.04] },
    // (large sprays, and enough to close the roof: with fewer it was stars on blue sky, where
    // a real one is a closed green ceiling)
    toALimb: 84,
    ofSize: 2.5,
    size: 0.68,
    reachBelowMiddle: 0.55,
    inner: { share: 0.4, radii: 0.7, tint: [0.86, 0.9, 0.86], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 2 },
      branchGroups: 3,
      // (its branches run on nearly to its sprays: it has no twigs, and ended short of
      // them its leaves hovered over bare whorls of wood)
      forksAt: { branch: 0.45, twig: 0.92 },
      thick: { stem: 0.07, branch: 0.04, twig: 0.015, tip: 0.01 },
      // (pale, as its bark is: darker, its twigs were another tree's)
      shade: [1.22, 1.28, 1.38],
      rootedBelow: 0,
      footInwards: 0,
      twigsTurnUp: false,
      // (it has no twigs to crook: its branches are)
      twigsCrook: { by: 0.14, leaveOver: 0 },
      branchesFromAfar: true,
    },
    hasTwigs: false,
  },
};

/** The grove tree's roof of leaves; `groveTreeWood` is its stems and limbs. */
export function groveTree(random: Random): PlantModel {
  return treeCrown(random, GROVE);
}

/** The grove tree's stems and limbs, to be drawn with its bark's own picture. */
export function groveTreeWood(): PlantModel {
  const { stem: stems, limb: limbs, forks } = GROVE_WOOD;
  const { wood, run } = createWoodRuns(GROVE_WOOD.metresAlong);
  for (const { foot, knee, fork, radius, ridges } of GROVE_STEMS) {
    const atFork = radius * stems.thick[4];
    const shin: Triple = [
      foot[0] + (knee[0] - foot[0]) * stems.shinAt,
      foot[1] + (knee[1] - foot[1]) * stems.shinAt,
      foot[2] + (knee[2] - foot[2]) * stems.shinAt,
    ];
    run(
      [
        [foot[0], foot[1] - stems.underGround, foot[2]],
        foot,
        shin,
        knee,
        fork,
        pastIt(knee, fork, atFork * forks.runsOn),
      ],
      [...stems.thick.map((share) => radius * share), atFork * forks.closesTo],
      stems.sides,
      stems.round,
      undefined,
      undefined,
      { count: ridges[0], turn: ridges[1], by: stems.ridgedBy },
    );
  }
  for (const which of GROVE_LIMBS.keys()) {
    const { stem, points } = groveLimb(which);
    const atFork = stem.radius * stems.thick[4];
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
