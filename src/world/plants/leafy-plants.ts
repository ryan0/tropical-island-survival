import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { createPlantShape, type PlantModel } from './plant-shape';

// The plants made of masses of leaves over dark cores, on stems. Each is one mesh: its leaves,
// dark cores and stems all take their pictures from the leaf atlas.

/**
 * Beach shrub (naupaka): rounded mounds of glossy paddle-leaved scrub. A low spreading mound, one
 * big mass of sprigs and two on its shoulders, over a dark heart.
 */
export function beachShrub(random: Random): PlantModel {
  const shrub = createPlantShape(random, { inLeafAtlas: true });
  shrub.addDarkCore({ centre: [0, 0.5, 0], radius: 0.72, halfHeight: 0.5, segments: 6, rings: 3 });
  shrub.addDarkCore({
    centre: [0.6, 0.36, 0.3],
    radius: 0.42,
    halfHeight: 0.3,
    segments: 5,
    rings: 3,
  });
  shrub.addDarkCore({
    centre: [-0.5, 0.34, -0.45],
    radius: 0.44,
    halfHeight: 0.3,
    segments: 5,
    rings: 3,
  });
  shrub.addLeafMass({
    centre: [0, 0.55, 0],
    radii: [1.0, 0.72, 1.0],
    sprigs: 66,
    sprigSize: 0.19,
    reachBelowMiddle: 0.35,
  });
  shrub.addLeafMass({
    centre: [0, 0.5, 0],
    radii: [0.78, 0.56, 0.78],
    sprigs: 20,
    sprigSize: 0.17,
    reachBelowMiddle: 0.4,
  });
  shrub.addLeafMass({
    centre: [0.66, 0.38, 0.32],
    radii: [0.62, 0.46, 0.62],
    sprigs: 30,
    sprigSize: 0.165,
    reachBelowMiddle: 0.3,
  });
  shrub.addLeafMass({
    centre: [-0.56, 0.36, -0.5],
    radii: [0.64, 0.45, 0.64],
    sprigs: 30,
    sprigSize: 0.165,
    reachBelowMiddle: 0.3,
  });
  shrub.addLeafMass({
    centre: [0.1, 0.3, 0.75],
    radii: [0.5, 0.36, 0.5],
    sprigs: 18,
    sprigSize: 0.16,
    reachBelowMiddle: 0.3,
  });
  return shrub.model();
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
export function scrubBush(random: Random): PlantModel {
  const scrub = createPlantShape(random, { inLeafAtlas: true });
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
      sprigSize: 0.2,
      reachBelowMiddle: 0.65,
    });
    scrub.addLeafMass({
      centre: [x, y, z],
      radii: [size * 0.6, size * 0.45, size * 0.6],
      sprigs: Math.round((12 * size) / 0.85),
      sprigSize: 0.18,
      reachBelowMiddle: 0.8,
    });
  }
  return scrub.model();
}

// A heliotrope's leaves are felted with silver hairs: grey-green beside the hedge's gloss.
const HELIOTROPE_SILVER: Triple = [1.24, 1.16, 1.58];
// Its limbs: where each ends, and the size of the flat mass of leaves it carries.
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
 * forks low into limbs running out nearly level, each ending in a flat mass of big silver-green
 * rosettes, so that the whole is an umbrella wider than it is tall.
 */
export function treeHeliotrope(random: Random): PlantModel {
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
      centre: [x, y, z],
      radius: size * 0.6,
      halfHeight: size * 0.22,
      segments: 5,
      rings: 3,
    });
    tree.addLeafMass({
      centre: [x, y, z],
      radii: [size, size * 0.42, size],
      sprigs: Math.round(33 * size),
      sprigSize: 0.32,
      reachBelowMiddle: 0.45,
      tint: HELIOTROPE_SILVER,
    });
    tree.addLeafMass({
      centre: [x, y - 0.05, z],
      radii: [size * 0.62, size * 0.3, size * 0.62],
      sprigs: Math.round(9 * size),
      sprigSize: 0.28,
      reachBelowMiddle: 0.8,
      tint: HELIOTROPE_SILVER,
    });
  }
  return tree.model();
}

// A grove tree's trunk is pale grey and smooth, and its leaves a soft green.
const GROVE_BARK: Triple = [0.98, 1.04, 1.16];
const GROVE_GREEN: Triple = [0.85, 1.0, 0.8];
const GROVE_ROOTS = 5;
// Its great limbs: where each ends, and the size of the mass of leaves it carries.
const GROVE_LIMBS: readonly Limb[] = [
  [3.2, 9.6, 0.8, 2.5],
  [-2.9, 10.0, -1.5, 2.6],
  [0.6, 9.8, -3.4, 2.4],
  [-1.2, 9.4, 3.2, 2.4],
  [2.2, 11.0, 2.6, 2.2],
  [0.0, 11.9, 0.0, 2.9],
];

/**
 * The grove tree of the islet's middle (Pisonia): a pale, smooth trunk a metre through, flared
 * at its foot, that forks into a few great limbs, the first of them low; and a crown of soft
 * leaves that closes with its neighbours' into one roof, with nothing but trunks under it.
 */
export function groveTree(random: Random): PlantModel {
  const tree = createPlantShape(random, { inLeafAtlas: true });
  const lowFork: Triple = [0.12, 3.6, 0.04];
  const highFork: Triple = [0.3, 5.4, 0.1];
  tree.addStem({
    from: [0, -0.4, 0],
    to: [0.04, 0.8, 0.0],
    fromRadius: 0.98,
    toRadius: 0.58,
    barkStart: 0,
    shade: GROVE_BARK,
    barkSpan: 0.03,
    sides: 9,
  });
  tree.addStem({
    from: [0.04, 0.8, 0.0],
    to: lowFork,
    fromRadius: 0.58,
    toRadius: 0.46,
    barkStart: 0.2,
    shade: GROVE_BARK,
    barkSpan: 0.03,
    sides: 9,
  });
  tree.addStem({
    from: lowFork,
    to: highFork,
    fromRadius: 0.46,
    toRadius: 0.34,
    barkStart: 0.5,
    shade: GROVE_BARK,
    barkSpan: 0.03,
    sides: 7,
  });
  // Roots run out over the ground from its foot, as a real one stands on a platform of them.
  for (let root = 0; root < GROVE_ROOTS; root++) {
    const angle = (root / GROVE_ROOTS) * FULL_TURN + 0.4;
    const reach = 1.7 + 0.5 * Math.sin(root * 2.3);
    tree.addStem({
      from: [Math.cos(angle) * 0.45, 0.42, Math.sin(angle) * 0.45],
      to: [Math.cos(angle) * reach, -0.3, Math.sin(angle) * reach],
      fromRadius: 0.24,
      toRadius: 0.07,
      barkStart: 0.1,
      shade: GROVE_BARK,
      barkSpan: 0.03,
    });
  }
  for (const [i, [x, y, z, size]] of GROVE_LIMBS.entries()) {
    // Two of the limbs leave the trunk low, and the rest from its top. Each goes out and up in
    // three reaches, bowing a little to one side on the way: a straight one is a candlestick's.
    const fork = i === 1 || i === 3 ? lowFork : highFork;
    const rise = y - fork[1];
    const bow = i % 2 === 0 ? 0.35 : -0.35;
    const knee: Triple = [x * 0.3 - z * 0.06 * bow, fork[1] + rise * 0.3, z * 0.3 + x * 0.06 * bow];
    const elbow: Triple = [
      x * 0.62 + z * 0.1 * bow,
      fork[1] + rise * 0.68,
      z * 0.62 - x * 0.1 * bow,
    ];
    tree.addStem({
      from: fork,
      to: knee,
      fromRadius: 0.27,
      toRadius: 0.2,
      barkStart: 0.3,
      shade: GROVE_BARK,
      barkSpan: 0.03,
      sides: 6,
    });
    tree.addStem({
      from: knee,
      to: elbow,
      fromRadius: 0.2,
      toRadius: 0.13,
      barkStart: 0.4,
      shade: GROVE_BARK,
      barkSpan: 0.03,
    });
    tree.addStem({
      from: elbow,
      to: [x * 0.9, y - 0.5, z * 0.9],
      fromRadius: 0.13,
      toRadius: 0.06,
      barkStart: 0.5,
      shade: GROVE_BARK,
      barkSpan: 0.03,
    });
    tree.addDarkCore({
      centre: [x, y, z],
      radius: size * 0.62,
      halfHeight: size * 0.36,
      segments: 6,
      rings: 3,
    });
    tree.addLeafMass({
      centre: [x, y, z],
      radii: [size, size * 0.6, size],
      sprigs: Math.round(38 * size),
      sprigSize: 0.43,
      reachBelowMiddle: 0.55,
      tint: GROVE_GREEN,
    });
    tree.addLeafMass({
      centre: [x, y - 0.2, z],
      radii: [size * 0.66, size * 0.42, size * 0.66],
      sprigs: Math.round(9 * size),
      sprigSize: 0.38,
      reachBelowMiddle: 0.9,
      tint: GROVE_GREEN,
    });
  }
  return tree.model();
}
