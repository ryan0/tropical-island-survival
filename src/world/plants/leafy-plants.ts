import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel, type PlantShape } from './plant-shape';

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
/** A twig's last stretch, this share of its length, runs along its rosette's stalk. */
const TWIG_TURNS_UP_OVER = 0.38;
interface Wood {
  twigGroups: { round: number; up: number };
  branchGroups: number;
  forksAt: { branch: number; twig: number };
  thick: { stem: number; branch: number; twig: number; tip: number };
  /** Its colour, as a multiple of the atlas's bark, which is a tan. */
  shade: Triple;
  /** A stem enters the ground this far below it, and this share of the way in towards the mound's foot. */
  rootedBelow: number;
  footInwards: number;
  /** Whether a twig turns up into its rosette along the rosette's stalk: a shrub's at arm's length; a tree's crown is not seen so near, and is spared the triangles. */
  twigsTurnUp: boolean;
  /**
   * Whether its branches are there from afar, as its stems are, and not only close up. A
   * tree's crown is looked up into from metres off: with its branches there only close up, its
   * rosettes hung in the sky.
   */
  branchesFromAfar?: boolean;
}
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

const midway = (a: Triple, b: Triple, share: number): Triple => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];

function meanOf(points: readonly Triple[]): Triple {
  const sum: [number, number, number] = [0, 0, 0];
  for (const [x, y, z] of points) {
    sum[0] += x;
    sum[1] += y;
    sum[2] += z;
  }
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
}

/** The things gathered by a key, in the order the keys were first met. */
function gathered<Thing>(things: readonly Thing[], keyOf: (thing: Thing) => number): Thing[][] {
  const groups = new Map<number, Thing[]>();
  for (const thing of things) {
    const key = keyOf(thing);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [thing]);
    else group.push(thing);
  }
  return [...groups.values()];
}

/**
 * The wood that carries a mound's rosettes: from each, a twig back to a fork it shares with its
 * neighbours; from each fork, a branch back to one of a few stems; and each stem down into the
 * ground by the mound's foot (or, for a tree's crown, back to the end of the limb that is its foot). Twigs and branches are there only close up, and grow out of what
 * they carry as the eye comes near; the stems are in the nearer shapes; from afar there is none.
 */
function growWoodUnder(
  shrub: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  wood: Wood = NAUPAKA_WOOD,
): void {
  const round = Math.round(wood.twigGroups.round * Math.sqrt(grown));
  const up = Math.round(wood.twigGroups.up * Math.sqrt(grown));
  const roundTheFoot = ([x, , z]: Triple) => Math.atan2(z - foot[2], x - foot[0]) / FULL_TURN + 0.5;
  const upFromTheFoot = ([x, y, z]: Triple) =>
    Math.atan2(y - foot[1], Math.hypot(x - foot[0], z - foot[2])) / (FULL_TURN / 4);
  const stem = (from: Triple, to: Triple, fromRadius: number, toRadius: number) => ({
    from,
    to,
    fromRadius,
    toRadius,
    barkStart: 0,
    barkSpan: 0.05,
    shade: wood.shade,
    sides: 3,
  });

  const twigGroups = gathered(
    rosettes,
    ({ centre }) =>
      Math.min(round - 1, Math.floor(roundTheFoot(centre) * round)) * 16 +
      Math.min(up - 1, Math.max(0, Math.floor(upFromTheFoot(centre) * up))),
  );
  const forks = twigGroups.map((group) => {
    const fork = midway(foot, meanOf(group.map(({ centre }) => centre)), wood.forksAt.twig);
    for (const { centre, faces } of group) {
      // (a twig ends a little behind its rosette's middle, in the cup)
      const tip: Triple = [
        centre[0] - faces[0] * 0.01,
        centre[1] - faces[1] * 0.01,
        centre[2] - faces[2] * 0.01,
      ];
      if (!wood.twigsTurnUp) {
        shrub.addStem({ ...stem(fork, tip, wood.thick.twig, wood.thick.tip), opensFrom: tip });
        continue;
      }
      // It comes up into its rosette along the rosette's own stalk: straight from the fork, a
      // bush's twigs were "a bundle of skewers".
      const length = Math.hypot(tip[0] - fork[0], tip[1] - fork[1], tip[2] - fork[2]);
      const knee: Triple = [
        tip[0] - faces[0] * length * TWIG_TURNS_UP_OVER,
        tip[1] - faces[1] * length * TWIG_TURNS_UP_OVER,
        tip[2] - faces[2] * length * TWIG_TURNS_UP_OVER,
      ];
      const atKnee = (wood.thick.twig + wood.thick.tip) / 2;
      shrub.addStem({ ...stem(fork, knee, wood.thick.twig, atKnee), opensFrom: tip });
      shrub.addStem({ ...stem(knee, tip, atKnee, wood.thick.tip), opensFrom: tip });
    }
    return fork;
  });
  const branchGroups = gathered(forks, (fork) =>
    Math.min(wood.branchGroups - 1, Math.floor(roundTheFoot(fork) * wood.branchGroups)),
  );
  for (const group of branchGroups) {
    const fork = midway(foot, meanOf(group), wood.forksAt.branch);
    for (const twigFork of group) {
      // (a shrub's branch too is there only close up, and grows out of the fork it carries)
      shrub.addStem(
        wood.branchesFromAfar === true
          ? {
              ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig),
              drawnIn: 'the nearer shapes',
            }
          : { ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig), opensFrom: twigFork },
      );
    }
    const inTheGround: Triple = [
      fork[0] + (foot[0] - fork[0]) * (1 - wood.footInwards),
      foot[1] - wood.rootedBelow,
      fork[2] + (foot[2] - fork[2]) * (1 - wood.footInwards),
    ];
    shrub.addStem({
      ...stem(inTheGround, fork, wood.thick.stem, wood.thick.branch),
      drawnIn: 'the nearer shapes',
    });
  }
}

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
    growWoodUnder(shrub, rosettes, [centre[0] * grown, 0, centre[2] * grown], grown);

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

// Its limbs: where each ends, and the size of the mass of leaves it carries.
const HELIOTROPE_LIMBS: readonly Limb[] = [
  [2.5, 3.3, 0.5, 1.45],
  [-2.2, 3.5, -1.0, 1.5],
  [0.4, 3.4, -2.6, 1.4],
  [-0.9, 3.2, 2.4, 1.4],
  [1.5, 3.9, 1.8, 1.25],
  [0.2, 4.4, 0.0, 1.7],
];
// Its leaves are its own (heliotrope-leaves.ts), in rosettes at the twigs' ends as naupaka's are
// and built the same way: a cup bearing their picture from afar, the leaves themselves near the
// eye, and wood to every one. A limb's end carries so many rosettes for a mass of the size given,
// each so large; an inner, darker shell of a few more keeps the sky from showing through the
// crown where the dark lump once did.
const HELIOTROPE = {
  facesSky: 0.3,
  hasNoSecondLayer: true,
  cupped: 0.62,
  shell: [0.88, 1.03],
} as const;
// (enough to close the crown: with fewer, sky showed between them and each was a leaf afloat)
const HELIOTROPE_ROSETTES = { toALimb: 64, ofSize: 1.45, size: 0.34 };
const HELIOTROPE_INNER = { share: 0.34, radii: 0.66, tint: [0.8, 0.82, 0.8] as Triple };
const HELIOTROPE_WOOD: Wood = {
  twigGroups: { round: 6, up: 3 },
  branchGroups: 3,
  forksAt: { branch: 0.4, twig: 0.72 },
  thick: { stem: 0.035, branch: 0.02, twig: 0.009, tip: 0.006 },
  // (the grey of its limbs' bark: a warm brown, its twigs were another tree's)
  shade: [0.6, 0.72, 0.95],
  rootedBelow: 0,
  footInwards: 0,
  // (straight: a crown's twigs are seen from metres below, and their bends cost a tree thousands of triangles)
  twigsTurnUp: false,
  branchesFromAfar: true,
};

// Its trunk and limbs wear bark of their own, cut from a photograph (plants.ts draws them as a
// part by themselves). The trunk is swollen at its foot, leans, and forks low into three limbs;
// each wanders out to a second fork, and from there two lesser limbs go on, crooked, to the ends
// that carry the crown's masses. (It was an upright trunk and six straight limbs fanned from one
// point: "a candelabra".) The picture goes round a trunk so many times and round a limb so many,
// and along them once in so many metres.
const HELIOTROPE_FORK: Triple = [0.46, 1.12, 0.2];
// From well under the ground (planted on a slope or tilted, a trunk that ended a hand under it
// showed its cut end on the downhill side) up to its fork: wide where it enters the ground, as a
// trunk's root collar is, upright to there, and leaning from there on. Where it is at each
// point, and how thick.
const HELIOTROPE_TRUNK = {
  points: [
    [0.1, -0.9, 0.04],
    [0.1, 0.08, 0.04],
    [0.16, 0.52, 0.07],
  ] as readonly Triple[],
  radii: [0.66, 0.4, 0.3, 0.25] as const,
  sides: 10,
};
// Where wood forks, the wood below runs on a little past the fork and closes to a point, and
// what springs from it begins a little way back inside it: so that no open end shows between
// the limbs, as the trunk's did ("gaps where the branches meet": Ryan, 7 December 2026). As
// shares of the thickness of the wood that forks.
const HELIOTROPE_FORKS = { runsOn: 0.9, closesTo: 0.22, beginsInside: 0.45 };
// Which two of the crown's masses each of the three limbs carries (HELIOTROPE_LIMBS, by number);
// how far out from the trunk's fork towards them, and how far up, its own fork is; and how thick
// the limbs are from the trunk's fork to their ends.
const HELIOTROPE_FRAME = {
  carries: [
    [0, 4],
    [1, 2],
    [3, 5],
  ] as const,
  forksOut: 0.46,
  forksUp: 0.4,
  radii: { first: [0.17, 0.14, 0.11], second: [0.1, 0.07, 0.04] } as const,
  /** How far a limb's bend stands off the straight line between its ends, in metres. */
  wanders: 0.22,
};
const HELIOTROPE_BARK = { roundTrunk: 4, roundLimb: 2, metresAlong: 0.42, limbSides: 6 };

/** Where a limb ends, for the limb whose mass of leaves is at `x, y, z`: inside the mass, under its middle. */
function heliotropeLimbEnd(x: number, y: number, z: number): Triple {
  return [x * 0.92, y - 0.25, z * 0.92];
}

const lengthOf = (from: Triple, to: Triple) =>
  Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);

/** Tree heliotrope's trunk and limbs, to be drawn with its bark's own picture. */
export function treeHeliotropeWood(): PlantModel {
  // (it has no leaves to place: its stream of random numbers is never drawn from)
  const wood = createPlantShape(() => 0.5, { inLeafAtlas: false });
  const { metresAlong } = HELIOTROPE_BARK;
  let along = 0;
  // A run of wood through `points`, as thick at each as `radii` says. `leaves` is the way the
  // wood it springs from runs there: its first ring is that wood's, round and level in the
  // trunk's top, and not drawn out along its own lean (which stood a ledge out of the fork's
  // far side).
  const run = (
    points: readonly Triple[],
    radii: readonly number[],
    isLimb: boolean,
    leaves?: Triple,
  ) => {
    const way = (from: Triple, to: Triple): Triple => {
      const length = lengthOf(from, to) || 1;
      return [(to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length];
    };
    // The way it runs at each point: at a bend, half way between the two stems that meet there.
    const runsAt = points.map((point, at): Triple => {
      if (at === 0 && leaves !== undefined) return leaves;
      const before = at > 0 ? way(points[at - 1], point) : way(point, points[at + 1]);
      const after = at + 1 < points.length ? way(point, points[at + 1]) : before;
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
        barkRound: isLimb ? HELIOTROPE_BARK.roundLimb : HELIOTROPE_BARK.roundTrunk,
        sides: isLimb ? HELIOTROPE_BARK.limbSides : HELIOTROPE_TRUNK.sides,
        runs: { atFoot: runsAt[at], atTop: runsAt[at + 1] },
      });
      along += span;
    }
  };
  const trunk = HELIOTROPE_TRUNK;
  const frame = HELIOTROPE_FRAME;
  const way = (from: Triple, to: Triple): Triple => [
    to[0] - from[0],
    to[1] - from[1],
    to[2] - from[2],
  ];
  /** The point so far from `from`, the way wood runs from `towards` to `from` (or back along it, for a distance under 0). */
  const pastIt = (towards: Triple, from: Triple, distance: number): Triple => {
    const length = lengthOf(towards, from) || 1;
    return [
      from[0] + ((from[0] - towards[0]) / length) * distance,
      from[1] + ((from[1] - towards[1]) / length) * distance,
      from[2] + ((from[2] - towards[2]) / length) * distance,
    ];
  };
  const forks = HELIOTROPE_FORKS;
  const trunkAtFork = trunk.radii[trunk.radii.length - 1];
  const belowFork = trunk.points[trunk.points.length - 1];
  run(
    [
      ...trunk.points,
      HELIOTROPE_FORK,
      pastIt(belowFork, HELIOTROPE_FORK, trunkAtFork * forks.runsOn),
    ],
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
  const trunksWay = way(belowFork, HELIOTROPE_FORK);
  frame.carries.forEach((pair, limb) => {
    const ends = pair.map((which) => {
      const [x, y, z] = HELIOTROPE_LIMBS[which];
      return heliotropeLimbEnd(x, y, z);
    });
    const between: Triple = [
      (ends[0][0] + ends[1][0]) / 2,
      (ends[0][1] + ends[1][1]) / 2,
      (ends[0][2] + ends[1][2]) / 2,
    ];
    const fork: Triple = [
      HELIOTROPE_FORK[0] + (between[0] - HELIOTROPE_FORK[0]) * frame.forksOut,
      HELIOTROPE_FORK[1] + (between[1] - HELIOTROPE_FORK[1]) * frame.forksUp,
      HELIOTROPE_FORK[2] + (between[2] - HELIOTROPE_FORK[2]) * frame.forksOut,
    ];
    // (each limb's bark begins where the last's left off, so that no two wear the same stretch)
    const firstBend = bend(HELIOTROPE_FORK, fork, 0.5, limb * 2.3 + 0.7);
    const limbAtFork = frame.radii.first[2];
    run(
      [
        pastIt(belowFork, HELIOTROPE_FORK, -trunkAtFork * forks.beginsInside),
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

/**
 * Tree heliotrope, the small tree of every atoll's beach top: a short, thick, leaning trunk that
 * forks low into limbs running out nearly level, each ending in a rounded mass of big pale
 * rosettes that hangs well down, so that the whole is a dome wider than it is tall. This is its
 * crown, with the wood that carries each rosette; `treeHeliotropeWood` is its trunk and limbs.
 */
export function treeHeliotrope(random: Random): PlantModel {
  const tree = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  const everyRosette: SprigPlace[] = [];
  for (const [x, y, z, size] of HELIOTROPE_LIMBS) {
    const end = heliotropeLimbEnd(x, y, z);
    const centre: Triple = [x, y - 0.1, z];
    const count = HELIOTROPE_ROSETTES.toALimb * (size / HELIOTROPE_ROSETTES.ofSize) ** 2;
    const rosettes = tree.addLeafMass({
      centre,
      radii: [size, size * 0.56, size],
      sprigs: Math.round(count),
      sprigSize: HELIOTROPE_ROSETTES.size,
      reachBelowMiddle: 0.7,
      ...HELIOTROPE,
    });
    const inner = tree.addLeafMass({
      centre,
      radii: [
        size * HELIOTROPE_INNER.radii,
        size * 0.56 * HELIOTROPE_INNER.radii,
        size * HELIOTROPE_INNER.radii,
      ],
      sprigs: Math.round(count * HELIOTROPE_INNER.share),
      sprigSize: HELIOTROPE_ROSETTES.size,
      reachBelowMiddle: 0.9,
      tint: HELIOTROPE_INNER.tint,
      ...HELIOTROPE,
    });
    // (the inner shell's are behind the outer's and have no twigs of their own)
    growWoodUnder(tree, rosettes, end, 1, HELIOTROPE_WOOD);
    everyRosette.push(...rosettes, ...inner);
  }
  return { ...tree.model(), sprigs: everyRosette };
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
