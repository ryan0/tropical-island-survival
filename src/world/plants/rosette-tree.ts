import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { Bough } from './boughs';
import type { LeafMass, SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel } from './plant-shape';
import { type CrownsWood, growCrownsWood } from './crowns-wood';
import type { Limb } from './wood-forks';
import type { SprigOutline } from './sprig-outlines';
import { boughsOf, type TreeFrame } from './tree-frames';

// The trees whose leaves stand in rosettes at their twigs' ends. Each is two models: its frame
// of trunk and limbs, drawn with bark of its own cut from a photograph (kinds/ draws it as a
// part by itself), and its crown, drawn from the leaf atlas: a cup bearing its leaves' picture
// from afar, the leaves themselves near the eye, and wood to every rosette. What a kind of tree
// is, is a `RosetteTree`: heliotrope-tree.ts, cordia-tree.ts. (A Pisonia is of several trunks, and
// has a frame of its own: pisonia-tree.ts.)

/** A kind of tree: where its crown's masses of leaves are, and its frame and its crown. */
export interface RosetteTree {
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
export interface TreeCrown {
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
  wood: CrownsWood;
  /**
   * Whether it has a shape for close up, with a twig to every rosette. A crown that hangs to a
   * man's height has; a roof far overhead has its branches only, which are there from afar.
   */
  hasTwigs: boolean;
}

/** The dark hollows between the clumps of a tree's crown (leaf-masses.ts). */
export const HOLLOWS = { apart: 1.3, deep: 0.22, dark: 0.34 };

/** One ridge of a tree's foot may fall this share short of another's reach: no two roots are of a size. */
export const A_FOOTS_RIDGES_ARE_UNEVEN_BY = 0.6;
// An old tree's roots: one or two of them long and the rest hardly there, each narrower the
// further it runs and turning aside as it goes, as a real foot has "one root large and the
// others small" that "wander". (Put to a young tree's foot with its roots made shorter, they
// lost five blind pairs of five to its longer and more even ones: "rounded knobs that stop
// dead beside the trunk like a clubbed foot".)
export const ROOTS_RUN_OUT = { uneven: 0.85, narrows: 1.5, wanders: 0.1 };

/** Where each limb ends, for a tree of one trunk: inside its mass, so far in towards the trunk (as a share) and so far under the mass's middle. */
export function endsOf(limbs: readonly Limb[], inwards: number, below: number): Triple[] {
  return limbs.map(([x, y, z]) => [x * inwards, y - below, z * inwards]);
}

/** A tree's crown, with the wood that carries each rosette. */
export function treeCrown(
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
    growCrownsWood(shape, rosettes, tree.ends[at], crown.wood);
    everyRosette.push(...rosettes, ...inner);
  }
  return { ...shape.model(), sprigs: everyRosette };
}

/** The crown of a tree of one trunk. */
export const crownOf = (
  random: Random,
  outlines: readonly SprigOutline[],
  { limbs, ends, crown, frame }: RosetteTree,
): PlantModel => treeCrown(random, outlines, { limbs, ends, crown, boughs: boughsOf(frame, ends) });
