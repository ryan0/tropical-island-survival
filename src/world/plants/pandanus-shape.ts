import type { Triple } from '../../core/maths';
import type { TreeFrame } from './tree-frames';

// Screw pine (pandanus): a thin trunk carried on a cone of prop roots, forking into a few
// thick, ringed branches that fork again, each ending in a head of long sword leaves set in a
// spiral, the young ones standing and the old arching over and hanging, with a skirt of dead
// leaves under the head and, on some trees, a fruit the size of a man's head hanging in one. It
// is three models, each drawn with a picture cut from photographs (kinds/screw-pine.ts): its trunk
// and branches, its roots (pandanus-wood.ts), and its leaves, dead leaves and fruit
// (pandanus-leaves.ts).

/** A shape of pandanus: where each branch ends in a head of leaves, where its trunk forks, which heads each limb from the fork carries, which head bears the fruit, and how far round its roots are turned. */
export interface PandanusShape {
  heads: readonly Triple[];
  forks: Triple;
  carries: readonly (readonly number[])[];
  fruitInHead: number;
  rootsTurned: number;
}

// There are two shapes, so that a grove is not one tree over and over: the smaller trees have
// five heads on a trunk that forks at a man's shoulder, and the larger are older, taller in
// the trunk, with six heads that reach wider.
export const YOUNG_PANDANUS: PandanusShape = {
  heads: [
    [1.0, 2.7, 0.2],
    [-0.8, 3.0, 0.5],
    [0.1, 3.5, -0.9],
    [-0.3, 2.3, -0.5],
    [0.5, 3.1, 0.9],
  ],
  forks: [0.08, 1.6, 0],
  // (it forks in twos and threes, and its branches fork again: five from one point were the
  // fingers of a hand)
  carries: [[0, 4], [1, 3], [2]],
  fruitInHead: 3,
  rootsTurned: 0,
};
export const OLD_PANDANUS: PandanusShape = {
  heads: [
    [-1.25, 3.1, 0.3],
    [0.9, 3.5, -0.7],
    [0.2, 4.1, 1.0],
    [-0.5, 3.8, -1.2],
    [1.35, 2.9, 0.7],
    [-0.9, 2.6, 1.25],
  ],
  forks: [-0.14, 1.95, 0],
  carries: [
    [0, 5],
    [1, 3],
    [2, 4],
  ],
  fruitInHead: 5,
  rootsTurned: 1.3,
};

/** The trunk: thin at the ground, where the roots carry it, thickest where the last of them leave. */
const TRUNK = {
  ground: 0.05,
  radiusAtGround: 0.11,
  rootsEnd: 0.55,
  radiusWhereRootsEnd: 0.145,
  radiusAtFork: 0.12,
};

/** A shape's trunk and branches. */
export function pandanusFrame(shape: PandanusShape): TreeFrame {
  return {
    trunk: {
      points: [
        [0, -0.9, 0],
        [0, TRUNK.ground, 0],
        [0, TRUNK.rootsEnd, 0],
      ],
      radii: [0.1, TRUNK.radiusAtGround, TRUNK.radiusWhereRootsEnd, TRUNK.radiusAtFork],
      sides: 9,
    },
    fork: shape.forks,
    carries: shape.carries,
    forksOut: 0.5,
    forksUp: 0.38,
    // (its branches are nearly as thick at a head as where they leave the trunk)
    radii: { first: [0.1, 0.09, 0.08], second: [0.075, 0.07, 0.062] },
    // (crooked: evenly bent, they were hose)
    wanders: 0.26,
    forks: { runsOn: 0.5, closesTo: 0.3, beginsInside: 1.7 },
    // (its rings a finger apart)
    bark: { round: 2, metresAlong: 0.3, limbSides: 7 },
  };
}

/** How thick the trunk is at a height, and how far its middle has leaned along x by then. */
export function trunkAt(shape: PandanusShape, height: number): { radius: number; leans: number } {
  const { ground, radiusAtGround, rootsEnd, radiusWhereRootsEnd, radiusAtFork } = TRUNK;
  if (height <= rootsEnd) {
    const up = Math.max(0, (height - ground) / (rootsEnd - ground));
    return { radius: radiusAtGround + (radiusWhereRootsEnd - radiusAtGround) * up, leans: 0 };
  }
  const up = (height - rootsEnd) / (shape.forks[1] - rootsEnd);
  return {
    radius: radiusWhereRootsEnd + (radiusAtFork - radiusWhereRootsEnd) * up,
    leans: shape.forks[0] * up,
  };
}
