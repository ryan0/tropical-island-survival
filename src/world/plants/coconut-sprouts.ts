import type { BufferGeometry } from 'three';
import { FULL_TURN } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles } from './plant-triangles';
import { addStrapLeaf, createLeafRandom, type StrapLeaf } from './spider-lily';
import { coconut, coconutFromAfar } from './things-on-the-ground';

// A coconut that has sprouted where it fell (docs/ISLET.md, "the stages of the coconut"): the
// nut lying half in the sand, grey and split at one end, and out of that end a sheaf of its
// first leaves, knee to waist high. A seedling's leaves are not a palm's feathers: each is one
// undivided blade, pleated along its length and folded to a V, standing nearly upright. They
// wear the spider lily's stretch of leaf (pictures/crinum.webp), which is ribbed along its
// length as they are, in a palm's darker green: no photograph of a seedling's leaf flat on was
// found that may be shipped.

const SPROUT_LEAF: StrapLeaf = {
  // (above the sand the plant is set into: the nut's top)
  springsFrom: 0.1,
  length: [0.42, 1.0],
  // (broad: narrow and folded nearly shut they were "grass blades")
  width: [0.1, 0.2],
  rises: [1.5, 1.18],
  bendsOver: [0.12, 0.6],
  // (folded along its midrib)
  channel: 0.5,
  footWidth: 0.3,
  widestAt: 0.6,
  // (These multiply the lily's picture, which since 7 December 2026 has more red and has blue
  // of its own, `plantsConfig.blueOfGreen`: they were set again then to the colours they gave
  // before.)
  oldTint: [
    [1.15, 1.02, 0.25],
    [1.37, 1.0, 0.18],
  ],
  shade: [0.7, 1],
  // (a palm's green: darker and bluer than the lily's)
  green: [0.66, 0.88, 0.38],
  // (a seedling's stalks are orange where they leave the nut)
  footTint: [2.1, 1.25, 0.5],
};
const SPROUT = {
  /** So many leaves near the eye and so many of them further off, each of so many lengths. */
  leaves: [4, 3],
  pieces: [4, 2],
  /**
   * A whole nut is this many times the nut's model, and is lifted this far (m): every plant is
   * set into the ground by eight hundredths of its size, as suits a tree's foot, and a nut set
   * so deep showed only its back.
   */
  nut: 0.19,
  // (and it is slimmer than a nut lately fallen, its husk shrunk, and lies a third in the sand:
  // as round as the model and sitting on the sand it was "an upright egg" with the leaves out
  // of its top)
  nutsGirth: 0.7,
  nutLifted: 0.0,
} as const;
/** The nut's model is this long from its middle to its stalk's end (things-on-the-ground.ts). */
const NUTS_HALF_LENGTH = 0.95;

function sproutShape(random: Random, isNear: boolean): BufferGeometry {
  const triangles = createTriangles();
  const leaves = SPROUT.leaves[0];
  const firstWay = random() * FULL_TURN;
  for (let leaf = 0; leaf < leaves; leaf++) {
    // (the same draws whether or not it is drawn, so that both shapes are the one plant)
    const way = firstWay + (leaf / leaves) * FULL_TURN + (random() - 0.5) * 0.8;
    const leafsOwn = createLeafRandom(random);
    if (!isNear && leaf >= SPROUT.leaves[1]) continue;
    // (its first leaf is its shortest and outermost, and the one that browns)
    addStrapLeaf(
      triangles,
      leafsOwn,
      SPROUT_LEAF,
      way,
      1 - leaf / (leaves - 1),
      leaf === 0,
      SPROUT.pieces[isNear ? 0 : 1],
      isNear ? 1 : 1.3,
    );
  }
  return triangles.geometry();
}

/** A sprouted nut's sheaf of first leaves: near the eye and from further off. */
export function coconutSprout(createRandom: () => Random): PlantModel {
  return { full: sproutShape(createRandom(), true), simpler: sproutShape(createRandom(), false) };
}

/** The nut it grows from, lying beside the shoot with the end it hung by at the shoot's foot. */
export function sproutedNut(): PlantModel {
  const beside = (nut: BufferGeometry) =>
    nut
      .scale(SPROUT.nut, SPROUT.nut * SPROUT.nutsGirth, SPROUT.nut * SPROUT.nutsGirth)
      .translate(NUTS_HALF_LENGTH * SPROUT.nut - 0.015, SPROUT.nutLifted, 0);
  return { full: beside(coconut()), simpler: beside(coconutFromAfar()) };
}
