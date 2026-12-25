import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import {
  A_FOOTS_RIDGES_ARE_UNEVEN_BY,
  crownOf,
  endsOf,
  HOLLOWS,
  type RosetteTree,
} from './rosette-tree';
import type { Limb } from './rosette-wood';
import type { SprigOutline } from './sprig-outlines';
import { frameWood } from './tree-frames';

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
      // (its foot spreads in the last hand's height above the ground, in ridges where its roots
      // leave it: spread evenly up to its knee, it was a post stood on the litter)
      points: [
        [0.1, -0.3, 0.04],
        [0.1, 0.08, 0.04],
        [0.115, 0.3, 0.05],
        [0.16, 0.52, 0.07],
      ],
      // (Narrow ridges, and from a trunk hardly wider at the ground than at the shin: as four
      // broad lobes from one half as wide again, it was "a small rough-barked tree wearing a
      // skirt", "an upturned bowl"; with no ridges at all, "a post pushed into the sand".)
      radii: [0.48, 0.42, 0.33, 0.3, 0.25],
      sides: 14,
      flutes: {
        count: 4,
        turn: 0.9,
        by: [1.6, 1, 0.3, 0.05],
        uneven: A_FOOTS_RIDGES_ARE_UNEVEN_BY,
        narrows: 1.5,
      },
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
    forks: { runsOn: 0.5, closesTo: 0.22, beginsInside: 1.7 },
    bark: { round: 3, metresAlong: 0.42, limbSides: 6 },
  },
  crown: {
    below: 0.1,
    tallness: 0.56,
    rosettes: {
      facesSky: 0.3,
      hasNoSecondLayer: true,
      cupped: 0.62,
      shell: [0.88, 1.03],
      // (its lowest whorls are at a man's head: darkened as a bush's skirts are, they were black
      // cut-outs against the sky)
      darkensBelow: 0.35,
      hollows: HOLLOWS,
    },
    // (enough to close the crown: with fewer, sky showed between them and each was a leaf afloat)
    // (a whorl is two hands across and they lie edge over edge, over a dark inside: a sixth
    // smaller, with a paler and thinner inside, the crown was "a hollow shell" with sky through it)
    toALimb: 56,
    ofSize: 1.45,
    size: 0.4,
    reachBelowMiddle: 0.7,
    inner: { share: 0.42, radii: 0.7, tint: [0.58, 0.62, 0.6], reachBelowMiddle: 0.9 },
    wood: {
      twigGroups: { round: 6, up: 3 },
      branchGroups: 3,
      forksAt: { branch: 0.4, twig: 0.72 },
      thick: { stem: 0.035, branch: 0.02, twig: 0.009 },
      // (its limbs' bark: a weathered grey buff. The blue its leaves' tint gives the whole crown, and
      // the blue of the light in its shade, make grey wood "navy wires", "smooth grey pipes".)
      shade: [0.92, 0.95, 0.84],
      crooks: { by: 0.13, leaveOver: 0.55 },
    },
    hasTwigs: true,
  },
};

/** Tree heliotrope's crown; `treeHeliotropeWood` is its trunk and limbs. */
export function treeHeliotrope(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return crownOf(random, outlines, HELIOTROPE);
}

/** Tree heliotrope's trunk and limbs, to be drawn with its bark's own picture. */
export function treeHeliotropeWood(): PlantModel {
  return frameWood(HELIOTROPE.frame, HELIOTROPE.ends);
}
