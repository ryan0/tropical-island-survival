import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel } from './plant-shape';
import { growWoodUnder, type Limb, type Wood } from './rosette-wood';

// The plants made of masses of leaves over dark cores, on stems. Each is one mesh: its leaves,
// dark cores and stems all take their pictures from the leaf atlas.

/**
 * Beach shrub (naupaka): rounded mounds of glossy paddle-leaved scrub. A low spreading mound, one
 * big mass of sprigs and two on its shoulders, over a dark heart.
 */
// Naupaka, the beach shrub (docs/ISLET.md). Every branch ends in a cup of leaves held up to the
// sky, and at a bush's edge the thin brown stems under them show. A cup is a hand and a half
// across whatever the bush's size: a bush twice as tall has four times as many, not cups twice
// as large, so a tall one is a model of its own (`grown`) and not the low one drawn larger.
// (its rosettes are cups, as steep as their outer leaves stand: naupaka-leaves.ts)
const NAUPAKA = {
  facesSky: 0.42,
  hasNoSecondLayer: true,
  cupped: 0.8,
  // (one closed roof of rosettes)
  shell: [0.9, 1.03],
} as const;
// Its wood: every rosette ends a twig, twigs gather into branches and branches into the stems
// that come out of the ground, so that nothing hangs in the air. A mound's rosettes are gathered
// by where they lie round its foot, so many groups round and so many up (for a bush of size 1),
// and those groups again; each fork is so far out from the mound's foot along the way to what it
// carries; and each length of wood is so thick, from the stem at the ground to the twig.
const NAUPAKA_WOOD: Wood = {
  twigGroups: { round: 10, up: 3 },
  branchGroups: 4,
  forksAt: { branch: 0.36, twig: 0.7 },
  thick: { stem: 0.026, branch: 0.016, twig: 0.01, tip: 0.007 },
  // (a pale tan-grey: darker, it was "chocolate rods")
  shade: [0.92, 0.98, 1.02],
  rootedBelow: 0.12,
  footInwards: 0.3,
  twigsTurnUp: true,
};
const NAUPAKA_ROSETTE = 0.22;
const NAUPAKA_ROSETTES = 236;
// A bush is a mound with three lower ones against it: each mass's middle and reach, how far its
// leaves go below its middle, and its share of the bush's rosettes.
const NAUPAKA_MASSES: readonly {
  centre: Triple;
  radii: Triple;
  reachBelowMiddle: number;
  share: number;
}[] = [
  // (each reaches down to the sand: ending a foot above it, a mound from the beach was "a dome
  // on posts over a dark gap, like a table")
  { centre: [0, 0.55, 0], radii: [1.0, 0.72, 1.0], reachBelowMiddle: 0.62, share: 0.4 },
  { centre: [0, 0.5, 0], radii: [0.78, 0.56, 0.78], reachBelowMiddle: 0.4, share: 0.1 },
  { centre: [0.66, 0.38, 0.32], radii: [0.62, 0.46, 0.62], reachBelowMiddle: 0.65, share: 0.2 },
  { centre: [-0.56, 0.36, -0.5], radii: [0.64, 0.45, 0.64], reachBelowMiddle: 0.65, share: 0.2 },
  { centre: [0.1, 0.3, 0.75], radii: [0.5, 0.36, 0.5], reachBelowMiddle: 0.6, share: 0.1 },
];
const times = ([x, y, z]: Triple, factor: number): Triple => [x * factor, y * factor, z * factor];

/**
 * A naupaka bush `grown` times the size of the low one, which is 1: the same mound, that many
 * times as large each way, covered in rosettes of the one size.
 */
export function beachShrub(random: Random, grown: number): PlantModel {
  const shrub = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  const everyRosette: SprigPlace[] = [];
  for (const { centre, radii, reachBelowMiddle, share } of NAUPAKA_MASSES) {
    const rosettes = shrub.addLeafMass({
      centre: times(centre, grown),
      radii: times(radii, grown),
      // (the leaves cover a surface, which grows as the square; a little less, for the far side
      // of a tall bush is seen by nobody)
      sprigs: Math.round(NAUPAKA_ROSETTES * share * grown ** 1.5),
      sprigSize: NAUPAKA_ROSETTE,
      reachBelowMiddle,
      ...NAUPAKA,
    });
    growWoodUnder(shrub, rosettes, [centre[0] * grown, 0, centre[2] * grown], grown, NAUPAKA_WOOD);

    everyRosette.push(...rosettes);
  }
  return { ...shrub.model(), sprigs: everyRosette };
}

// Beach sunflower (Wollastonia biflora; docs/ISLET.md): a scrambling thicket waist to chest
// high at the top of a beach and the wood's edge, of rough, toothed leaves the size of a hand,
// sprinkled with yellow daisies no bigger than a coin. Its picture holds three clumps of its
// leaves and one flower head.
const SUNFLOWER_LEAVES = [0, 1, 2] as const;
const SUNFLOWER_FLOWER = [3] as const;
const SUNFLOWER_CLUMP = 0.12;
// (the leaves' tone would dim the yellow)
const SUNFLOWER_YELLOW: Triple = [1.7, 1.6, 1.3];
// A sprawl of mounds: each one's middle, its reach and its share of the leaves.
const SUNFLOWER_MOUNDS: readonly { centre: Triple; radii: Triple; share: number }[] = [
  { centre: [0, 0.5, 0], radii: [1.3, 0.72, 1.3], share: 0.46 },
  { centre: [0.95, 0.32, 0.5], radii: [0.8, 0.46, 0.8], share: 0.2 },
  { centre: [-0.85, 0.3, -0.7], radii: [0.85, 0.42, 0.85], share: 0.2 },
  { centre: [0.2, 0.25, -1.05], radii: [0.7, 0.36, 0.7], share: 0.14 },
];
const SUNFLOWER_CLUMPS = 300;
const SUNFLOWER_FLOWERS = 36;

// Its stems are thin and green, scrambling up from the foot of each mound to every clump of
// leaves and every flower head. (Its clumps were flat discs hung round dark lumps, which showed
// between them as dark slabs: now each is folded up a little, as its leaves stand round a stem's
// end, and stands on a stem.)
const SUNFLOWER_WOOD: Wood = {
  twigGroups: { round: 8, up: 2 },
  branchGroups: 3,
  forksAt: { branch: 0.4, twig: 0.74 },
  thick: { stem: 0.013, branch: 0.009, twig: 0.006, tip: 0.004 },
  shade: [0.7, 0.98, 0.62],
  rootedBelow: 0.1,
  footInwards: 0.4,
  twigsTurnUp: true,
};
/** How steeply a clump's leaves stand round their stem's end. */
const SUNFLOWER_CUPPED = 0.5;
const SUNFLOWER_SHELL: readonly [number, number] = [0.88, 1.04];

export function beachSunflower(random: Random): PlantModel {
  const thicket = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  for (const { centre, radii, share } of SUNFLOWER_MOUNDS) {
    const foot: Triple = [centre[0], 0, centre[2]];
    const clumps = thicket.addLeafMass({
      centre,
      radii,
      sprigs: Math.round(SUNFLOWER_CLUMPS * (radii[0] / 1.3) ** 2 * 0.46),
      sprigSize: SUNFLOWER_CLUMP,
      // (down to the ground: a thicket is leaves to its foot)
      reachBelowMiddle: 0.68,
      facesSky: 0.35,
      sprigCells: SUNFLOWER_LEAVES,
      cupped: SUNFLOWER_CUPPED,
      shell: SUNFLOWER_SHELL,
    });
    growWoodUnder(thicket, clumps, foot, 1, SUNFLOWER_WOOD);
    const flowers = thicket.addLeafMass({
      centre,
      radii: [radii[0] * 1.04, radii[1] * 1.06, radii[2] * 1.04],
      sprigs: Math.round(SUNFLOWER_FLOWERS * share),
      sprigSize: 0.034,
      reachBelowMiddle: 0.15,
      facesSky: 0.5,
      sprigCells: SUNFLOWER_FLOWER,
      tint: SUNFLOWER_YELLOW,
      hasNoSecondLayer: true,
    });
    growWoodUnder(thicket, flowers, foot, 1, SUNFLOWER_WOOD);
  }
  return thicket.model();
}

const BROADLEAF_LIMBS: readonly Limb[] = [
  [1.9, 3.3, 0.6, 1.25],
  [-1.7, 3.5, -0.8, 1.3],
  [0.3, 3.4, -1.9, 1.2],
  [0.1, 4.5, 0.2, 1.6],
  [-0.6, 3.2, 1.7, 1.2],
  [1.3, 4.0, -1.0, 1.1],
  [-1.2, 4.2, 0.9, 1.1],
];

// Its flowers are an orange no other plant on the islet has: a few small whorls of it over each
// mass of leaves, made as the leaves' sprigs are and coloured.
const CORDIA_ORANGE: Triple = [2.9, 1.15, 0.3];

/**
 * Broadleaf tree (Cordia, the islanders' carving wood): a small spreading tree, its trunk forking
 * into limbs that bend out and then up, each into its own mass of leaves, with clusters of orange
 * flowers over them. `flowersPlacedBy` is the flowers' own stream of random numbers.
 */
export function broadleafTree(random: Random, flowersPlacedBy: Random): PlantModel {
  const tree = createPlantShape(random, { inLeafAtlas: true });
  tree.addStem({
    from: [0, -0.3, 0],
    to: [0.15, 1.5, 0.1],
    fromRadius: 0.3,
    toRadius: 0.2,
    barkStart: 0,
  });
  tree.addStem({
    from: [0.15, 1.4, 0.1],
    to: [0.25, 2.4, 0.1],
    fromRadius: 0.2,
    toRadius: 0.15,
    barkStart: 0.2,
  });
  for (const [i, [x, y, z, size]] of BROADLEAF_LIMBS.entries()) {
    const elbow: Triple = [x * 0.55, 2.3 + (y - 2.3) * 0.35, z * 0.55];
    // The first three fork from low on the trunk, the rest from its top.
    const fork: Triple = [0.25, i < 3 ? 1.5 : 2.3, 0.1];
    tree.addStem({ from: fork, to: elbow, fromRadius: 0.11, toRadius: 0.07, barkStart: 0.3 });
    tree.addStem({
      from: elbow,
      to: [x * 0.9, y - 0.3, z * 0.9],
      fromRadius: 0.07,
      toRadius: 0.03,
      barkStart: 0.5,
    });
    tree.addDarkCore({
      centre: [x, y, z],
      radius: size * 0.5,
      halfHeight: size * 0.34,
      segments: 5,
      rings: 3,
    });
    tree.addLeafMass({
      centre: [x, y, z],
      radii: [size, size * 0.62, size],
      sprigs: Math.round(46 * size),
      sprigSize: 0.24,
      reachBelowMiddle: 0.6,
    });
    tree.addLeafMass({
      centre: [x, y - 0.1, z],
      radii: [size * 0.65, size * 0.4, size * 0.65],
      sprigs: Math.round(14 * size),
      sprigSize: 0.22,
      reachBelowMiddle: 0.9,
    });
    tree.addLeafMass(
      {
        centre: [x, y, z],
        radii: [size * 1.06, size * 0.68, size * 1.06],
        sprigs: Math.round(6 * size),
        sprigSize: 0.085,
        reachBelowMiddle: 0.25,
        tint: CORDIA_ORANGE,
      },
      flowersPlacedBy,
    );
  }
  return tree.model();
}

const SCRUB_STEMS: readonly Limb[] = [
  [0.0, 1.25, 0.0, 0.85],
  [0.75, 0.85, 0.35, 0.62],
  [-0.7, 0.95, -0.3, 0.66],
  [0.15, 0.7, -0.8, 0.55],
  [-0.25, 0.6, 0.8, 0.55],
];

// Scrub (docs/ISLET.md): naupaka grown tall and loose in the shelter behind the hedge, as most of
// an islet's scrub is. A few stout stems lean out from one foot, each carrying a head of rosettes,
// and the bare wood shows under them. It is built as the hedge's shrub is: every rosette ends a
// twig, and the nearest are drawn as their own leaves. (It was leaf cards hung round dark lumps,
// which showed as black stones at arm's length.)
const SCRUB_WOOD: Wood = {
  twigGroups: { round: 6, up: 2 },
  branchGroups: 2,
  forksAt: { branch: 0.5, twig: 0.76 },
  thick: { stem: 0.04, branch: 0.022, twig: 0.011, tip: 0.007 },
  shade: NAUPAKA_WOOD.shade,
  rootedBelow: 0.15,
  footInwards: 0.5,
  twigsTurnUp: true,
};
/** A head of the size the largest is has this many rosettes; a smaller one fewer, as its surface is less. */
const SCRUB_ROSETTES = { toAHead: 62, ofSize: 0.85 };
/** Each stem leaves the ground this share of the way out from the bush's middle to under its head. */
const SCRUB_FOOT_OUT = 0.22;

export function scrubBush(random: Random): PlantModel {
  const scrub = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  const everyRosette: SprigPlace[] = [];
  for (const [x, y, z, size] of SCRUB_STEMS) {
    const rosettes = scrub.addLeafMass({
      centre: [x, y, z],
      radii: [size, size * 0.74, size],
      sprigs: Math.round(SCRUB_ROSETTES.toAHead * (size / SCRUB_ROSETTES.ofSize) ** 2),
      sprigSize: NAUPAKA_ROSETTE,
      reachBelowMiddle: 0.5,
      ...NAUPAKA,
    });
    growWoodUnder(scrub, rosettes, [x * SCRUB_FOOT_OUT, 0, z * SCRUB_FOOT_OUT], 1, SCRUB_WOOD);
    everyRosette.push(...rosettes);
  }
  return { ...scrub.model(), sprigs: everyRosette };
}
