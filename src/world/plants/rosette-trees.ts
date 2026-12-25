import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { boughFrom, type Bough } from './boughs';
import type { LeafMass, SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel } from './plant-shape';
import { growWoodUnder, type Limb, type Wood } from './rosette-wood';
import type { SprigOutline } from './sprig-outlines';
import {
  boughsOf,
  closedBetween,
  createWoodRuns,
  frameWood,
  pastIt,
  way,
  type TreeFrame,
  type WoodItLeaves,
} from './tree-frames';
import { lengthOfSides } from '../../core/maths';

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

/** What a tree's crown is grown from: its masses of leaves, where each limb's wood ends, and the bough that carries each. */
interface CrownGrown {
  limbs: readonly Limb[];
  ends: readonly Triple[];
  boughs: readonly Bough[];
  crown: TreeCrown;
}

/** A tree's crown: a mass of rosettes at each limb's end. */
interface TreeCrown {
  /** A mass's middle is so far under its limb's own height, and it is so tall for its reach. */
  below: number;
  tallness: number;
  /** How its rosettes are set and stand (leaf-masses.ts). */
  rosettes: Pick<
    LeafMass,
    'facesSky' | 'hasNoSecondLayer' | 'cupped' | 'shell' | 'darkensBelow' | 'hollows' | 'sprigCells'
  >;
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

/** The dark hollows between the clumps of a tree's crown (leaf-masses.ts). */
const HOLLOWS = { apart: 1.3, deep: 0.22, dark: 0.34 };

/** One ridge of a tree's foot may fall this share short of another's reach: no two roots are of a size. */
const A_FOOTS_RIDGES_ARE_UNEVEN_BY = 0.6;
// An old tree's roots: one or two of them long and the rest hardly there, each narrower the
// further it runs and turning aside as it goes, as a real foot has "one root large and the
// others small" that "wander". (Put to a young tree's foot with its roots made shorter, they
// lost five blind pairs of five to its longer and more even ones: "rounded knobs that stop
// dead beside the trunk like a clubbed foot".)
const ROOTS_RUN_OUT = { uneven: 0.85, narrows: 1.5, wanders: 0.1 };

/** How much a Cordia's roots taper as they run out (plant-shape.ts, `tapers`). */
const ROOTS_TAPER = 0.24;

/** Where each limb ends, for a tree of one trunk: inside its mass, so far in towards the trunk (as a share) and so far under the mass's middle. */
function endsOf(limbs: readonly Limb[], inwards: number, below: number): Triple[] {
  return limbs.map(([x, y, z]) => [x * inwards, y - below, z * inwards]);
}

/** A tree's crown, with the wood that carries each rosette. */
function treeCrown(
  random: Random,
  outlines: readonly SprigOutline[],
  tree: CrownGrown,
): PlantModel {
  const { crown } = tree;
  const shape = createPlantShape(random, {
    inLeafAtlas: true,
    hasCloseUp: crown.hasTwigs,
    hasFarther: true,
  });
  const everyRosette: SprigPlace[] = [];
  for (const [at, limb] of tree.limbs.entries()) {
    const [x, y, z, size] = limb;
    shape.turnWith(tree.boughs[at]);
    const centre: Triple = [x, y - crown.below, z];
    const count = crown.toALimb * (size / crown.ofSize) ** 2;
    const rosettes = shape.addLeafMass({
      centre,
      radii: [size, size * crown.tallness, size],
      sprigs: Math.round(count),
      sprigSize: crown.size,
      reachBelowMiddle: crown.reachBelowMiddle,
      outlines,
      fromAfar: 'pairs of sprigs',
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
      fromAfar: 'fewer pairs of sprigs',
      outlines,
      ...crown.rosettes,
    });
    // (the inner shell's are behind the outer's and have no twigs of their own)
    growWoodUnder(shape, rosettes, tree.ends[at], 1, crown.wood);
    everyRosette.push(...rosettes, ...inner);
  }
  return { ...shape.model(), sprigs: everyRosette };
}

/** The crown of a tree of one trunk. */
const crownOf = (
  random: Random,
  outlines: readonly SprigOutline[],
  { limbs, ends, crown, frame }: RosetteTree,
): PlantModel => treeCrown(random, outlines, { limbs, ends, crown, boughs: boughsOf(frame, ends) });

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
      thick: { stem: 0.035, branch: 0.02, twig: 0.009, tip: 0.006 },
      // (its limbs' bark: a weathered grey buff. The blue its leaves' tint gives the whole crown, and
      // the blue of the light in its shade, make grey wood "navy wires", "smooth grey pipes".)
      shade: [0.92, 0.95, 0.84],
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
export function treeHeliotrope(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return crownOf(random, outlines, HELIOTROPE);
}

/** Tree heliotrope's trunk and limbs, to be drawn with its bark's own picture. */
export function treeHeliotropeWood(): PlantModel {
  return frameWood(HELIOTROPE.frame, HELIOTROPE.ends);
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
      thick: { stem: 0.048, branch: 0.03, twig: 0.015, tip: 0.009 },
      // (a pale grey, as its twigs are: darker, in the crown's shade they were black wires;
      // with less blue than a grey, for the blue its leaves' tint gives the whole crown)
      // (and with some brown in it: "grey angular pipes", a judge, 24 December 2026)
      shade: [0.82, 0.86, 0.69],
      shadeAtLimb: [0.66, 0.63, 0.5],
      rootedBelow: 0,
      footInwards: 0,
      twigsTurnUp: false,
      // (its twigs are grey and crooked, bare but at their ends)
      // (no more: the rule of space measures a crown by its furthest twig)
      twigsCrook: { by: 0.24, leaveOver: 0.6 },
      branchesFromAfar: true,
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

// The grove tree of the islet's middle (Pisonia): two or three pale, smooth, crooked stems from
// one foot, standing on a platform of roots, each forking into limbs that bow as they rise; and
// a thin roof of large soft leaves far overhead that closes with its neighbours', with nothing
// under it but trunks and its own litter. Its leaves are its own (pisonia-leaves.ts).
/** One of a grove tree's stems: where it leaves the ground, the knee it bends at, the fork it ends in, how thick it is at breast height, which limbs it carries, and its foot's ridges (so many, the first so far round). */
interface GroveStem {
  foot: Triple;
  knee: Triple;
  fork: Triple;
  radius: number;
  limbs: readonly number[];
  ridges: readonly [count: number, turn: number];
}

/** A shape of grove tree: where its limbs' masses of leaves are, and its stems. */
interface GroveShape {
  limbs: readonly Limb[];
  stems: readonly GroveStem[];
}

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
const GROVE_WOOD = {
  // A stem is so thick, as shares of its thickness at breast height: under the ground, at its
  // shin, its knee and its fork (its foot's rings between the first two are `atItsFoot`); its
  // shin is this share of the way from foot to knee; and it stands so far under the ground.
  // Its foot is not round: it stands out in ridges where its roots leave it. (Sheer and
  // round, a stem was a pipe stood on the litter; with roots of their own shapes pegged into
  // it, it stood on claws.)
  // (And it spreads in its last hand's height: its ankle, so far above the ground, is hardly
  // thicker than its shin. Spread evenly from the ground to its shin, half a metre up, a foot
  // was a post that widened: "the ground at base of tree... should more visually match the
  // fact there is a tree sprouting from it", Ryan, 7 December 2026.)
  stem: {
    // (Its foot is roots, as the Cordia's: ridges of its own skin that run out a pace and go
    // under, 8 December 2026. `atItsFoot` is its rings where they lie: how far over the
    // ground each is, how thick the stem is there, and by how much its roots stand out. A
    // stem's roots reach away from the clump it stands in, and a quarter as far towards its
    // neighbours. Before them it was a swollen bell, hardly ridged: with ridges as deep as
    // the darker trees' and no light on their flanks it had stood in flat fins, "a tent's
    // flaps", and as a bell it was "a pipe on a flange with a hard round rim". Fewer roots
    // to a stem and none on its slender ones lost five blind pairs of five: "pipes or sawn
    // posts".)
    thick: [2.3, 1.08, 0.94, 0.74],
    // (They go under within a long stride of the trunk's axis, half as far as before: longer,
    // and as thin as they were long, they "lie on the ground like horns", 24 December 2026.
    // And they are broader: `rootsNarrow` is how much each narrows as it runs out.)
    // (Taller and narrower, so that their backs might be round, its roots lost three blind
    // pairs of three to these: "knife-crested, flat-flanked", "a ruled line".)
    atItsFoot: [
      // (Its roots go on down under the litter: ending at the ground's own height they stopped
      // there as blunt stubs, and where the ground falls away they stood out of it.)
      { up: -0.3, thick: 1.8, ridgedBy: 1.75 },
      { up: -0.15, thick: 1.7, ridgedBy: 1.4 },
      { up: -0.045, thick: 1.6, ridgedBy: 1.08 },
      { up: 0.015, thick: 1.52, ridgedBy: 0.86 },
      { up: 0.08, thick: 1.43, ridgedBy: 0.64 },
      { up: 0.2, thick: 1.28, ridgedBy: 0.34 },
      { up: 0.4, thick: 1.15, ridgedBy: 0.11 },
    ],
    ridgedUnderGround: 1.2,
    rootsNarrow: 0.8,
    ridgedAtShin: 0.03,
    reachesTowardsItsNeighbours: 0.25,
    // (its bark is pale: it takes this share of a foot's stain and of the dark of its nooks)
    darkened: 0.45,
    shinAt: 0.24,
    underGround: 1,
    // (enough sides that a ridge is rounded: with twelve, each was a spike of two faces)
    sides: 16,
  },
  // A limb goes out and up in three reaches, bowing a little to one side on the way (a straight
  // one is a candlestick's): so thick at each, as shares of its stem's thickness, and at its end.
  limb: { thick: [0.42, 0.27], atEnd: 0.07, sides: 6, bows: 0.6 },
  forks: { runsOn: 0.9, closesTo: 0.15, beginsInside: 1.1 },
  bark: { round: 5, metresAlong: 0.32 },
};

/** The stem that carries a limb, and where the limb's reaches and its end are. */
function groveLimb(
  shape: GroveShape,
  which: number,
): { stem: GroveStem; points: Triple[]; bough: Bough } {
  const stem = shape.stems.find(({ limbs }) => limbs.includes(which));
  if (stem === undefined) throw new Error(`no stem of the grove tree carries limb ${which}`);
  const [x, y, z] = shape.limbs[which];
  const { fork } = stem;
  const rise = y - fork[1];
  const outX = x - fork[0];
  const outZ = z - fork[2];
  const bow = (which % 2 === 0 ? 1 : -1) * GROVE_WOOD.limb.bows;
  return {
    stem,
    bough: boughFrom(fork, [x, y, z]),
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
    thick: { stem: 0.07, branch: 0.04, twig: 0.015, tip: 0.01 },
    // (pale, as its bark is: darker, its twigs were another tree's)
    // (grey: of the atlas's tan times a paler tan they were pink)
    shade: [0.82, 0.92, 1.1],
    rootedBelow: 0,
    footInwards: 0,
    twigsTurnUp: false,
    // (it has no twigs to crook: its branches are)
    twigsCrook: { by: 0.14, leaveOver: 0 },
    branchesFromAfar: true,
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

/**
 * A limb is so thick where it begins inside the wood it leaves, as a share of that wood's
 * thickness, and thins to its own once it is out: begun at its own thickness, it stood out of
 * the end of a pipe, "a visible collar".
 */
const AS_THICK_AS_WHAT_IT_LEAVES = 0.96;

/** A grove tree's stems and limbs. */
function groveWood(shape: GroveShape): PlantModel {
  const { stem: stems, limb: limbs, forks, bark } = GROVE_WOOD;
  const { model, run } = createWoodRuns(bark.metresAlong, true);
  const barkOf = new Map<GroveStem, WoodItLeaves['bark']>();
  for (const stem of shape.stems) {
    const { foot, knee, fork, radius, ridges, limbs: carried } = stem;
    const atFork = radius * stems.thick[3];
    const shin: Triple = [
      foot[0] + (knee[0] - foot[0]) * stems.shinAt,
      foot[1] + (knee[1] - foot[1]) * stems.shinAt,
      foot[2] + (knee[2] - foot[2]) * stems.shinAt,
    ];
    // (a ring of its foot stands on the stem's own line, so far over the ground)
    const overItsFoot = (up: number): Triple => [
      foot[0] + ((shin[0] - foot[0]) * up) / (shin[1] - foot[1]),
      foot[1] + up,
      foot[2] + ((shin[2] - foot[2]) * up) / (shin[1] - foot[1]),
    ];
    const fromTheClumpsMiddle = lengthOfSides(foot[0], foot[2]);
    const itsBark = run(
      [
        [foot[0], foot[1] - stems.underGround, foot[2]],
        ...stems.atItsFoot.map(({ up }) => overItsFoot(up)),
        shin,
        knee,
        fork,
        closedBetween(
          knee,
          fork,
          carried.map((which) => groveLimb(shape, which).points[0]),
          atFork * forks.runsOn,
        ),
      ],
      [
        radius * stems.thick[0],
        ...stems.atItsFoot.map(({ thick }) => radius * thick),
        ...stems.thick.slice(1).map((share) => radius * share),
        atFork * forks.closesTo,
      ],
      stems.sides,
      bark.round,
      undefined,
      undefined,
      {
        count: ridges[0],
        turn: ridges[1],
        by: [
          stems.ridgedUnderGround,
          ...stems.atItsFoot.map(({ ridgedBy }) => ridgedBy),
          stems.ridgedAtShin,
        ],
        ...ROOTS_RUN_OUT,
        narrows: stems.rootsNarrow,
        darkened: stems.darkened,
        facesOut:
          fromTheClumpsMiddle === 0
            ? undefined
            : {
                x: foot[0] / fromTheClumpsMiddle,
                z: foot[2] / fromTheClumpsMiddle,
                least: stems.reachesTowardsItsNeighbours,
              },
      },
    );
    barkOf.set(stem, itsBark);
  }
  // (the fork among a stem's points: after the one under the ground, its foot's, its shin and its knee)
  const forkIsPoint = stems.atItsFoot.length + 3;
  for (const which of shape.limbs.keys()) {
    const { stem, points, bough } = groveLimb(shape, which);
    const itsBark = barkOf.get(stem);
    if (itsBark === undefined) throw new Error('a stem of the grove tree has no bark');
    const atFork = stem.radius * stems.thick[3];
    const inside = atFork * forks.beginsInside;
    const kneeToFork = way(stem.knee, stem.fork);
    run(
      [pastIt(stem.knee, stem.fork, -inside), ...points],
      [
        atFork * AS_THICK_AS_WHAT_IT_LEAVES,
        ...limbs.thick.map((share) => stem.radius * share),
        limbs.atEnd,
      ],
      limbs.sides,
      bark.round,
      {
        runs: kneeToFork,
        bark: itsBark,
        at: forkIsPoint - inside / lengthOfSides(...kneeToFork),
      },
      undefined,
      undefined,
      bough,
    );
  }
  return model();
}
