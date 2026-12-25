import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import {
  A_FOOTS_RIDGES_ARE_UNEVEN_BY,
  crownOf,
  endsOf,
  HOLLOWS,
  ROOTS_RUN_OUT,
  type RosetteTree,
} from './rosette-tree';
import type { Limb } from './rosette-wood';
import type { SprigOutline } from './sprig-outlines';
import { frameWood } from './tree-frames';

// The broadleaf tree round the home clearing (Cordia, the islanders' carving wood): a small
// spreading tree, wider than tall, on a short trunk that leans and forks at a man's height into
// crooked limbs; a dense round crown whose skirts hang; orange flowers at its shoots' ends. Its
// leaves are its own (cordia-leaves.ts).

/** How much its roots taper as they run out (trunk-ridges.ts, `tapers`). */
const ROOTS_TAPER = 0.24;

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
        [-0.05, -0.4, 0],
        [-0.02, -0.12, 0],
        [0, 0.03, 0],
        [0.015, 0.12, 0.004],
        [0.05, 0.25, 0.015],
        [0.1, 0.38, 0.03],
        [0.3, 0.74, 0.1],
        [0.44, 1.3, 0.05],
      ],
      radii: [0.34, 0.33, 0.3, 0.28, 0.255, 0.235, 0.22, 0.205, 0.2],
      sides: 14,
      // (Its foot is a few roots of unequal reach, each leaving the trunk as a ridge at a
      // man's knee, running out over the ground and going under it a pace from the trunk, no
      // wider at its end than where it left: as five blunt lobes all round, "like an
      // elephant's foot", where a real one's roots "are few and unequal, several times longer
      // than wide, taper along their length, and run on over the ground before going under".
      // Its two lowest rings are its roots' ends going under: a root's back rounds over and runs
      // down, further out the deeper, so that where the ground falls away it goes on down it.
      // With the lowest ring straight below them, a metre down, each ended there in a wall; run
      // out level instead, twice as far, each was a plank with a sharp edge over the falling
      // ground, "like a fin or a spear lying on the sand".)
      flutes: {
        count: 5,
        turn: 0.7,
        by: [2.6, 2.3, 1.75, 1.1, 0.48, 0.15, 0.03],
        uneven: A_FOOTS_RIDGES_ARE_UNEVEN_BY,
        narrows: 1,
        tapers: ROOTS_TAPER,
        wanders: 0.04,
      },
    },
    fork: [0.42, 1.7, -0.1],
    carries: [
      [0, 5],
      [1, 2],
      [4, 6, 3],
    ],
    // (its limbs go out nearly level before they rise, and they are crooked: rising evenly at
    // half a right angle, they were a vase)
    forksOut: 0.5,
    forksUp: 0.26,
    radii: { first: [0.165, 0.135, 0.11], second: [0.095, 0.07, 0.048] },
    wanders: 0.42,
    forks: { runsOn: 0.5, closesTo: 0.22, beginsInside: 1.7 },
    bark: { round: 4, metresAlong: 0.32, limbSides: 6 },
  },
  crown: {
    below: 0,
    tallness: 0.62,
    rosettes: {
      facesSky: 0.3,
      hasNoSecondLayer: true,
      cupped: 0.4,
      shell: [0.88, 1.03],
      darkensBelow: 0.3,
      hollows: HOLLOWS,
      // (one spray in sixteen is the one in flower: one in four, a tree was "hung with oranges")
      sprigCells: [0, 1, 3, 0, 1, 3, 0, 1, 3, 0, 1, 3, 0, 1, 3, 2],
    },
    // (a closed, dense dome: with fewer its twigs showed everywhere against the sky)
    // (and of large sprays: its leaves are a hand's length and more)
    // (no larger: the rule of space measures a crown by its sprays' reach, and with larger
    // ones four of its thirty trees found no room)
    toALimb: 84,
    ofSize: 1.3,
    size: 0.39,
    reachBelowMiddle: 0.7,
    inner: { share: 0.5, radii: 0.66, tint: [0.8, 0.84, 0.8], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 2 },
      branchGroups: 3,
      // (its twigs are short: long, they were an umbrella's spokes under an open crown)
      forksAt: { branch: 0.45, twig: 0.86 },
      // (a finger thick, down to a pencil: thinner, they were hairlines, and the limbs ended
      // bluntly in brooms of them)
      thick: { stem: 0.048, branch: 0.03, twig: 0.015 },
      // (a pale grey, as its twigs are: darker, in the crown's shade they were black wires;
      // with less blue than a grey, for the blue its leaves' tint gives the whole crown)
      // (and with some brown in it: "grey angular pipes", a judge, 24 December 2026)
      shade: [0.82, 0.86, 0.69],
      shadeAtLimb: [0.66, 0.63, 0.5],
      // (its twigs are grey and crooked, bare but at their ends; and no more crooked than this, for
      // the rule of space measures a crown by its furthest twig)
      crooks: { by: 0.24, leaveOver: 0.6 },
    },
    hasTwigs: true,
  },
};

/** The broadleaf tree's crown; `broadleafTreeWood` is its trunk and limbs. */
export function broadleafTree(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return crownOf(random, outlines, CORDIA);
}

/** The broadleaf tree's trunk and limbs, to be drawn with its bark's own picture. */
export function broadleafTreeWood(): PlantModel {
  return frameWood(CORDIA.frame, CORDIA.ends);
}

// Its larger trees are old ones, of another shape, so that no tree stands beside its twin: the
// trunk leans the other way, is stouter and forks lower, and its limbs go other ways.
const CORDIA_OLD_LIMBS: readonly Limb[] = [
  [-2.0, 3.4, 0.5, 1.3],
  [1.6, 3.6, -1.0, 1.25],
  [0.4, 3.3, 2.0, 1.2],
  [-0.2, 4.6, -0.3, 1.6],
  [0.9, 3.2, -2.1, 1.15],
  [-1.5, 4.1, -1.2, 1.15],
  [1.5, 4.3, 1.1, 1.1],
];
const CORDIA_OLD: RosetteTree = {
  limbs: CORDIA_OLD_LIMBS,
  ends: endsOf(CORDIA_OLD_LIMBS, 0.9, 0.3),
  frame: {
    ...CORDIA.frame,
    trunk: {
      points: [
        [0.05, -0.42, 0],
        [0.02, -0.12, 0],
        [0, 0.03, 0],
        [-0.01, 0.1, -0.003],
        [-0.02, 0.15, -0.006],
        [-0.035, 0.2, -0.012],
        [-0.075, 0.29, -0.025],
        [-0.12, 0.36, -0.04],
        [-0.34, 0.7, -0.1],
        [-0.42, 1.12, 0.02],
      ],
      radii: [0.38, 0.37, 0.34, 0.325, 0.315, 0.305, 0.285, 0.27, 0.25, 0.235, 0.23],
      sides: 14,
      // (an old tree's roots run further than a young one's)
      flutes: {
        count: 5,
        turn: 2.1,
        by: [2.5, 2.2, 1.75, 1.4, 1, 0.55, 0.23, 0.08],
        ...ROOTS_RUN_OUT,
        narrows: 1,
        tapers: ROOTS_TAPER,
      },
    },
    fork: [-0.32, 1.48, 0.14],
    carries: [
      [0, 5],
      [1, 4],
      [2, 6, 3],
    ],
    radii: { first: [0.19, 0.15, 0.12], second: [0.1, 0.075, 0.048] },
  },
  crown: CORDIA.crown,
};

/** The broadleaf tree's larger, older shape: its crown. */
export function broadleafTreeOld(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return crownOf(random, outlines, CORDIA_OLD);
}

/** The broadleaf tree's larger, older shape: its trunk and limbs. */
export function broadleafTreeOldWood(): PlantModel {
  return frameWood(CORDIA_OLD.frame, CORDIA_OLD.ends);
}
