import type { Random } from '../../core/random';
import { groveLimb, type GroveShape, groveWood } from './pisonia-wood';
import type { PlantModel } from './plant-shape';
import { treeCrown, type TreeCrown } from './rosette-tree';
import type { SprigOutline } from './sprig-outlines';

// The grove tree of the islet's middle (Pisonia): two or three pale, smooth, crooked stems from
// one foot, standing on a platform of roots, each forking into limbs that bow as they rise; and
// a thin roof of large soft leaves far overhead that closes with its neighbours', with nothing
// under it but trunks and its own litter. Its leaves are its own (pisonia-leaves.ts).

// The grove has two shapes of tree, so that no tree stands beside its twin: its smaller trees
// are three stems from one foot, one stout and two slender, and its larger ones are old, one
// great stem and a slender second. All wander: a real grove is a thicket of pale stems of
// every age, none straight. Their roofs are wide enough to meet their neighbours' (narrower,
// each was an umbrella with sky round it, and the grove's floor lay in open sun).
const GROVE_YOUNG: GroveShape = {
  limbs: [
    [3.8, 9.6, 0.95, 2.75],
    [-3.4, 10.0, -1.8, 2.85],
    [0.7, 9.8, -4.0, 2.65],
    [-1.4, 9.4, 3.8, 2.65],
    [2.6, 11.0, 3.1, 2.4],
    [0.0, 11.9, 0.0, 3.1],
  ],
  stems: [
    {
      foot: [0.3, 0.1, 0.1],
      knee: [1.05, 2.6, 0.6],
      fork: [0.5, 5.4, 0.2],
      radius: 0.33,
      limbs: [0, 4, 5],
      ridges: [6, 0.4],
    },
    {
      foot: [-0.4, 0.1, -0.35],
      knee: [-1.3, 2.2, -0.85],
      fork: [-1.0, 4.4, -1.7],
      radius: 0.2,
      limbs: [1, 2],
      ridges: [5, 1.9],
    },
    {
      foot: [-0.25, 0.1, 0.55],
      knee: [-0.4, 1.9, 1.55],
      fork: [-1.0, 3.9, 1.75],
      radius: 0.14,
      limbs: [3],
      ridges: [4, 0.2],
    },
  ],
};
const GROVE_OLD: GroveShape = {
  limbs: [
    [-3.9, 10.2, 1.3, 2.8],
    [3.3, 9.7, -2.4, 2.75],
    [1.1, 9.5, 4.0, 2.6],
    [-1.8, 10.6, -3.7, 2.65],
    [4.0, 11.3, 1.9, 2.4],
    [-0.2, 12.3, 0.3, 3.1],
  ],
  stems: [
    {
      foot: [-0.3, 0.1, 0.1],
      knee: [-1.0, 3.1, -0.4],
      fork: [-0.2, 6.0, 0.2],
      radius: 0.42,
      limbs: [0, 3, 4, 5],
      ridges: [7, 1.3],
    },
    {
      foot: [0.6, 0.1, -0.1],
      knee: [1.7, 2.3, 0.9],
      fork: [1.5, 4.7, 1.2],
      radius: 0.19,
      limbs: [1, 2],
      ridges: [4, 2.7],
    },
  ],
};

const GROVE_CROWN: TreeCrown = {
  below: 0,
  tallness: 0.55,
  // (its sprays face the sky, each much as the next: turned every way, the roof from
  // underneath was a chequer of black cards and lime ones)
  rosettes: {
    facesSky: 0.5,
    hasNoSecondLayer: true,
    cupped: 0.45,
    shell: [0.86, 1.04],
    darkensBelow: 0.3,
  },
  // (large sprays, and enough to close the roof: with fewer it was stars on blue sky, where
  // a real one is a closed green ceiling)
  // (few and large: its leaves are a hand and a half long, and a roof of them is coarse)
  toALimb: 62,
  ofSize: 2.5,
  size: 0.8,
  reachBelowMiddle: 0.55,
  inner: { share: 0.4, radii: 0.7, tint: [0.86, 0.9, 0.86], reachBelowMiddle: 0.9 },
  wood: {
    twigGroups: { round: 6, up: 2 },
    branchGroups: 3,
    // (its branches run on nearly to its sprays: it has no twigs, and ended short of
    // them its leaves hovered over bare whorls of wood)
    forksAt: { branch: 0.45, twig: 0.92 },
    thick: { stem: 0.07, branch: 0.04, twig: 0.015 },
    // (pale, as its bark is: darker, its twigs were another tree's)
    // (grey: of the atlas's tan times a paler tan they were pink)
    shade: [0.82, 0.92, 1.1],
    // (it has no twigs to crook: its branches are)
    crooks: { by: 0.14, leaveOver: 0 },
  },
  hasTwigs: false,
};

/** A grove tree's roof of leaves. */
function groveCrown(
  random: Random,
  outlines: readonly SprigOutline[],
  shape: GroveShape,
): PlantModel {
  const limbs = shape.limbs.map((_, which) => groveLimb(shape, which));
  return treeCrown(random, outlines, {
    limbs: shape.limbs,
    ends: limbs.map(({ points }) => points[2]),
    boughs: limbs.map(({ bough }) => bough),
    crown: GROVE_CROWN,
  });
}

/** The grove's smaller tree: its roof of leaves; `groveTreeWood` is its stems and limbs. */
export function groveTree(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return groveCrown(random, outlines, GROVE_YOUNG);
}

/** The grove's smaller tree: its stems and limbs, to be drawn with its bark's own picture. */
export function groveTreeWood(): PlantModel {
  return groveWood(GROVE_YOUNG);
}

/** The grove's larger, older tree: its roof of leaves. */
export function groveTreeOld(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return groveCrown(random, outlines, GROVE_OLD);
}

/** The grove's larger, older tree: its stems and limbs. */
export function groveTreeOldWood(): PlantModel {
  return groveWood(GROVE_OLD);
}
