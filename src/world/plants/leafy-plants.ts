import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { createPlantShape, type PlantModel } from './plant-shape';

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
const NAUPAKA = { facesSky: 0.55, stalks: 0.03 } as const;
const NAUPAKA_ROSETTE = 0.155;
const NAUPAKA_ROSETTES = 220;
// A bush is a mound with three lower ones against it: each mass's middle and reach, how far its
// leaves go below its middle, and its share of the bush's rosettes.
const NAUPAKA_MASSES: readonly {
  centre: Triple;
  radii: Triple;
  reachBelowMiddle: number;
  share: number;
}[] = [
  { centre: [0, 0.55, 0], radii: [1.0, 0.72, 1.0], reachBelowMiddle: 0.35, share: 0.4 },
  { centre: [0, 0.5, 0], radii: [0.78, 0.56, 0.78], reachBelowMiddle: 0.4, share: 0.12 },
  { centre: [0.66, 0.38, 0.32], radii: [0.62, 0.46, 0.62], reachBelowMiddle: 0.3, share: 0.19 },
  { centre: [-0.56, 0.36, -0.5], radii: [0.64, 0.45, 0.64], reachBelowMiddle: 0.3, share: 0.19 },
  { centre: [0.1, 0.3, 0.75], radii: [0.5, 0.36, 0.5], reachBelowMiddle: 0.3, share: 0.1 },
];
// (well inside the leaves: close up there is a second layer of them between it and the eye)
const NAUPAKA_CORES: readonly { centre: Triple; radius: number; halfHeight: number }[] = [
  { centre: [0, 0.42, 0], radius: 0.6, halfHeight: 0.42 },
  { centre: [0.6, 0.3, 0.3], radius: 0.35, halfHeight: 0.26 },
  { centre: [-0.5, 0.3, -0.45], radius: 0.36, halfHeight: 0.26 },
];

const times = ([x, y, z]: Triple, factor: number): Triple => [x * factor, y * factor, z * factor];

/**
 * A naupaka bush `grown` times the size of the low one, which is 1: the same mound, that many
 * times as large each way, covered in rosettes of the one size.
 */
export function beachShrub(random: Random, grown: number): PlantModel {
  const shrub = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  for (const { centre, radius, halfHeight } of NAUPAKA_CORES) {
    shrub.addDarkCore({
      centre: times(centre, grown),
      radius: radius * grown,
      halfHeight: halfHeight * grown,
      segments: 6,
      rings: 3,
    });
  }
  for (const { centre, radii, reachBelowMiddle, share } of NAUPAKA_MASSES) {
    shrub.addLeafMass({
      centre: times(centre, grown),
      radii: times(radii, grown),
      // (the leaves cover a surface, which grows as the square; a little less, for the far side
      // of a tall bush is seen by nobody)
      sprigs: Math.round(NAUPAKA_ROSETTES * share * grown ** 1.5),
      sprigSize: NAUPAKA_ROSETTE,
      reachBelowMiddle,
      ...NAUPAKA,
    });
  }
  return shrub.model();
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

export function beachSunflower(random: Random): PlantModel {
  const thicket = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  for (const { centre, radii } of SUNFLOWER_MOUNDS) {
    thicket.addDarkCore({
      centre: [centre[0], centre[1] * 0.8, centre[2]],
      radius: radii[0] * 0.62,
      halfHeight: radii[1] * 0.62,
      segments: 6,
      rings: 3,
    });
    thicket.addLeafMass({
      centre,
      radii,
      sprigs: Math.round(SUNFLOWER_CLUMPS * (radii[0] / 1.3) ** 2 * 0.46),
      sprigSize: SUNFLOWER_CLUMP,
      reachBelowMiddle: 0.5,
      facesSky: 0.35,
      sprigCells: SUNFLOWER_LEAVES,
    });
  }
  for (const { centre, radii, share } of SUNFLOWER_MOUNDS) {
    thicket.addLeafMass({
      centre,
      radii: [radii[0] * 1.04, radii[1] * 1.06, radii[2] * 1.04],
      sprigs: Math.round(SUNFLOWER_FLOWERS * share),
      sprigSize: 0.034,
      reachBelowMiddle: 0.15,
      facesSky: 0.5,
      sprigCells: SUNFLOWER_FLOWER,
      tint: SUNFLOWER_YELLOW,
    });
  }
  return thicket.model();
}

/** Where a limb ends, and the size of the mass of leaves it carries. */
type Limb = readonly [x: number, y: number, z: number, size: number];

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

/**
 * Scrub bush: taller and looser than the beach shrub, a few leaning stems each carrying a mass of
 * smaller leaves, with twigs showing between them.
 */
// (its leaves are naupaka's, which most of an islet's scrub is: looser than the hedge's and in
// the shade behind it. How many sprigs it has is as it was, since the shared stream of random
// numbers counts them; they are smaller, so that a large bush has no leaves a foot long.)
export function scrubBush(random: Random): PlantModel {
  const scrub = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  for (const [x, y, z, size] of SCRUB_STEMS) {
    scrub.addStem({
      from: [x * 0.15, -0.15, z * 0.15],
      to: [x * 0.8, y - 0.25, z * 0.8],
      fromRadius: 0.045,
      toRadius: 0.02,
      barkStart: 0.2,
    });
    scrub.addDarkCore({
      centre: [x, y, z],
      radius: size * 0.36,
      halfHeight: size * 0.27,
      segments: 5,
      rings: 3,
    });
    scrub.addLeafMass({
      centre: [x, y, z],
      radii: [size, size * 0.74, size],
      sprigs: Math.round((46 * size) / 0.85),
      sprigSize: 0.15,
      reachBelowMiddle: 0.65,
      facesSky: 0.4,
    });
    scrub.addLeafMass({
      centre: [x, y, z],
      radii: [size * 0.6, size * 0.45, size * 0.6],
      sprigs: Math.round((12 * size) / 0.85),
      sprigSize: 0.14,
      reachBelowMiddle: 0.8,
      facesSky: 0.4,
    });
  }
  return scrub.model();
}

// A heliotrope's leaves are a pale green, lighter and a little greyer than the hedge's for their
// felt of fine hairs (silver only in some lights: made grey they were not the plant, by the
// photographs; made the hedge's own green they could not be told from it), and its crown is
// sprinkled with curled heads of small cream flowers.
const HELIOTROPE_PALE: Triple = [1.22, 1.26, 1.42];
const HELIOTROPE_CREAM: Triple = [2.5, 2.05, 2.7];
// Its limbs: where each ends, and the size of the mass of leaves it carries.
const HELIOTROPE_LIMBS: readonly Limb[] = [
  [2.5, 3.3, 0.5, 1.45],
  [-2.2, 3.5, -1.0, 1.5],
  [0.4, 3.4, -2.6, 1.4],
  [-0.9, 3.2, 2.4, 1.4],
  [1.5, 3.9, 1.8, 1.25],
  [0.2, 4.4, 0.0, 1.7],
];

/**
 * Tree heliotrope, the small tree of every atoll's beach top: a short, thick, leaning trunk that
 * forks low into limbs running out nearly level, each ending in a rounded mass of big pale
 * rosettes that hangs well down, so that the whole is a dome wider than it is tall.
 * `flowersPlacedBy` is its flowers' own stream of random numbers.
 */
export function treeHeliotrope(random: Random, flowersPlacedBy: Random): PlantModel {
  const tree = createPlantShape(random, { inLeafAtlas: true });
  const fork: Triple = [0.35, 1.5, 0.15];
  tree.addStem({
    from: [0, -0.3, 0],
    to: fork,
    fromRadius: 0.36,
    toRadius: 0.24,
    barkStart: 0,
    shade: 1.15,
  });
  for (const [x, y, z, size] of HELIOTROPE_LIMBS) {
    // Out first, and only then up: the limbs run nearly level under the crown.
    const elbow: Triple = [x * 0.6, 1.7 + (y - 1.7) * 0.45, z * 0.6];
    tree.addStem({
      from: fork,
      to: elbow,
      fromRadius: 0.15,
      toRadius: 0.09,
      barkStart: 0.3,
      shade: 1.15,
    });
    tree.addStem({
      from: elbow,
      to: [x * 0.92, y - 0.25, z * 0.92],
      fromRadius: 0.09,
      toRadius: 0.04,
      barkStart: 0.5,
      shade: 1.15,
    });
    tree.addDarkCore({
      centre: [x, y - 0.1, z],
      radius: size * 0.6,
      halfHeight: size * 0.3,
      segments: 5,
      rings: 3,
    });
    tree.addLeafMass({
      centre: [x, y - 0.1, z],
      radii: [size, size * 0.56, size],
      sprigs: Math.round(33 * size),
      sprigSize: 0.32,
      reachBelowMiddle: 0.7,
      tint: HELIOTROPE_PALE,
    });
    tree.addLeafMass({
      centre: [x, y - 0.15, z],
      radii: [size * 0.62, size * 0.36, size * 0.62],
      sprigs: Math.round(9 * size),
      sprigSize: 0.28,
      reachBelowMiddle: 0.9,
      tint: HELIOTROPE_PALE,
    });
    tree.addLeafMass(
      {
        centre: [x, y - 0.1, z],
        radii: [size * 1.05, size * 0.6, size * 1.05],
        sprigs: Math.round(7 * size),
        sprigSize: 0.1,
        reachBelowMiddle: 0.3,
        tint: HELIOTROPE_CREAM,
      },
      flowersPlacedBy,
    );
  }
  return tree.model();
}

// A grove tree's trunks are pale grey and smooth, and its leaves a light green that the sky
// shows through: its roof is thin.
const GROVE_BARK: Triple = [1.12, 1.17, 1.28];
const GROVE_GREEN: Triple = [0.98, 1.14, 0.86];
const GROVE_ROOTS = 5;
// Its limbs: where each ends, and the size of the mass of leaves it carries.
const GROVE_LIMBS: readonly Limb[] = [
  [3.2, 9.6, 0.8, 2.5],
  [-2.9, 10.0, -1.5, 2.6],
  [0.6, 9.8, -3.4, 2.4],
  [-1.2, 9.4, 3.2, 2.4],
  [2.2, 11.0, 2.6, 2.2],
  [0.0, 11.9, 0.0, 2.9],
];
// It stands on two or three stems from one foot, each crooked: where each leaves the ground, the
// knee it bends at, the fork it ends in, how thick it is at its foot, and which limbs it carries.
const GROVE_STEMS: readonly {
  foot: Triple;
  knee: Triple;
  fork: Triple;
  radius: number;
  limbs: readonly number[];
}[] = [
  {
    foot: [0.25, -0.4, 0.1],
    knee: [0.75, 2.6, 0.5],
    fork: [0.5, 5.4, 0.2],
    radius: 0.5,
    limbs: [0, 4, 5],
  },
  {
    foot: [-0.3, -0.4, -0.25],
    knee: [-1.1, 2.2, -0.9],
    fork: [-1.0, 4.4, -1.5],
    radius: 0.38,
    limbs: [1, 2],
  },
  {
    foot: [-0.15, -0.4, 0.4],
    knee: [-0.5, 1.9, 1.3],
    fork: [-0.9, 3.9, 1.7],
    radius: 0.3,
    limbs: [3],
  },
];

/**
 * The grove tree of the islet's middle (Pisonia): two or three pale, smooth, crooked stems from
 * one foot, each forking into limbs that bow as they rise; and a thin roof of soft light leaves
 * that closes with its neighbours', with nothing under it but trunks and its own litter.
 */
export function groveTree(random: Random): PlantModel {
  const tree = createPlantShape(random, { inLeafAtlas: true });
  // Roots run out over the ground from its foot, as a real one stands on a platform of them.
  for (let root = 0; root < GROVE_ROOTS; root++) {
    const angle = (root / GROVE_ROOTS) * FULL_TURN + 0.4;
    const reach = 1.7 + 0.5 * Math.sin(root * 2.3);
    tree.addStem({
      from: [Math.cos(angle) * 0.4, 0.4, Math.sin(angle) * 0.4],
      to: [Math.cos(angle) * reach, -0.3, Math.sin(angle) * reach],
      fromRadius: 0.22,
      toRadius: 0.07,
      barkStart: 0.1,
      shade: GROVE_BARK,
      barkSpan: 0.03,
    });
  }
  for (const { foot, knee, fork, radius, limbs } of GROVE_STEMS) {
    tree.addStem({
      from: foot,
      to: knee,
      fromRadius: radius * 1.35,
      toRadius: radius * 0.86,
      barkStart: 0,
      shade: GROVE_BARK,
      barkSpan: 0.03,
      sides: 8,
    });
    tree.addStem({
      from: knee,
      to: fork,
      fromRadius: radius * 0.86,
      toRadius: radius * 0.66,
      barkStart: 0.3,
      shade: GROVE_BARK,
      barkSpan: 0.03,
      sides: 7,
    });
    for (const limb of limbs) {
      const [x, y, z, size] = GROVE_LIMBS[limb];
      // Each limb goes out and up in three reaches, bowing a little to one side on the way: a
      // straight one is a candlestick's.
      const rise = y - fork[1];
      const outX = x - fork[0];
      const outZ = z - fork[2];
      const bow = limb % 2 === 0 ? 0.35 : -0.35;
      const first: Triple = [
        fork[0] + outX * 0.3 - outZ * 0.06 * bow,
        fork[1] + rise * 0.3,
        fork[2] + outZ * 0.3 + outX * 0.06 * bow,
      ];
      const second: Triple = [
        fork[0] + outX * 0.62 + outZ * 0.1 * bow,
        fork[1] + rise * 0.68,
        fork[2] + outZ * 0.62 - outX * 0.1 * bow,
      ];
      const start = radius * 0.5;
      tree.addStem({
        from: fork,
        to: first,
        fromRadius: start,
        toRadius: start * 0.76,
        barkStart: 0.3,
        shade: GROVE_BARK,
        barkSpan: 0.03,
        sides: 6,
      });
      tree.addStem({
        from: first,
        to: second,
        fromRadius: start * 0.76,
        toRadius: start * 0.5,
        barkStart: 0.4,
        shade: GROVE_BARK,
        barkSpan: 0.03,
      });
      tree.addStem({
        from: second,
        to: [fork[0] + outX * 0.92, y - 0.5, fork[2] + outZ * 0.92],
        fromRadius: start * 0.5,
        toRadius: 0.06,
        barkStart: 0.5,
        shade: GROVE_BARK,
        barkSpan: 0.03,
      });
      // (no dark heart to its masses of leaves: the sky shows through a real one's roof)
      tree.addLeafMass({
        centre: [x, y, z],
        radii: [size, size * 0.55, size],
        sprigs: Math.round(40 * size),
        sprigSize: 0.43,
        reachBelowMiddle: 0.55,
        tint: GROVE_GREEN,
      });
      tree.addLeafMass({
        centre: [x, y - 0.2, z],
        radii: [size * 0.66, size * 0.4, size * 0.66],
        sprigs: Math.round(10 * size),
        sprigSize: 0.38,
        reachBelowMiddle: 0.9,
        tint: GROVE_GREEN,
      });
    }
  }
  return tree.model();
}
