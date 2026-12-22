import type { BufferGeometry } from 'three';
import type { Random } from '../../core/random';
import { beachCreeper, beachPea } from './beach-creeper';
import { drawLeafPictures } from './leaf-atlas';
import { beachShrub, beachSunflower, scrubBush, youngBeachShrub } from './leafy-plants';
import {
  broadleafTree,
  broadleafTreeOld,
  broadleafTreeOldWood,
  broadleafTreeWood,
  groveTree,
  groveTreeOld,
  groveTreeOldWood,
  groveTreeWood,
  treeHeliotrope,
  treeHeliotropeWood,
} from './rosette-trees';
import {
  pandanusLeaves,
  pandanusOldLeaves,
  pandanusOldRoots,
  pandanusOldWood,
  pandanusRoots,
  pandanusWood,
} from './pandanus';
import type { PlantModel } from './plant-shape';
import { atollFern } from './atoll-fern';
import { coconutSprout, sproutedNut } from './coconut-sprouts';
import { driftwood, driftwoodFromAfar, driftwoodStick } from './driftwood';
import type { PlantScans } from './scans';
import { spiderLily } from './spider-lily';
import { createFallenPisoniaLeaf, createPisoniaSpray } from './pisonia-leaves';
import { createCordiaSpray } from './cordia-leaves';
import { createHeliotropeRosette } from './heliotrope-leaves';
import { createNaupakaRosette } from './naupaka-leaves';
import { outlinesOfSprigs } from './sprig-outlines';
import {
  coconut,
  coconutFromAfar,
  coralLump,
  coralLumpFromAfar,
  deadBush,
  fallenFrond,
  fallenFrondFromAfar,
  fallenTrunk,
  stump,
} from './things-on-the-ground';

export type { PlantModel } from './plant-shape';

// The island's plants other than the palms and the grass, and what lies on the ground under them.

export interface PlantModels {
  /** The picture the leafy plants share: four sprigs of leaves, the dark inside of a bush, a strip of bark. */
  leafAtlas: HTMLCanvasElement;
  /** Bark on its own, for stems that are not part of a leafy plant. */
  bark: HTMLCanvasElement;
  beachShrub: PlantModel;
  /** A tall hedge shrub: the same bush with more leaves, not larger ones. */
  beachShrubTall: PlantModel;
  beachShrubYoung: PlantModel;
  broadleafTree: PlantModel;
  /** Its trunk and limbs, drawn with its bark on its own. */
  broadleafTreeWood: PlantModel;
  /** Its larger trees are old ones, of another shape: their crown, and their trunk and limbs. */
  broadleafTreeOld: PlantModel;
  broadleafTreeOldWood: PlantModel;
  scrubBush: PlantModel;
  /** The spider lily (its name here is from when it was a plain star of leaves). */
  rosette: PlantModel;
  fern: PlantModel;
  coconutSprout: PlantModel;
  sproutedNut: PlantModel;
  /** The same plant, grown, with its head of white flowers. */
  rosetteInFlower: PlantModel;
  screwPineLeaves: PlantModel;
  /** Drawn with the bark on its own. */
  screwPineStems: PlantModel;
  /** Its prop roots, drawn with their own bark. */
  screwPineRoots: PlantModel;
  /** Its larger trees are old ones, of another shape: their leaves, stems and roots. */
  screwPineOldLeaves: PlantModel;
  screwPineOldStems: PlantModel;
  screwPineOldRoots: PlantModel;
  fallenFrond: PlantModel;
  vineMat: PlantModel;
  peaMat: PlantModel;
  stump: PlantModel;
  fallenTrunk: PlantModel;
  coralLump: PlantModel;
  driftwood: PlantModel;
  driftwoodLog: PlantModel;
  driftwoodStickBroken: PlantModel;
  driftwoodStickCrooked: PlantModel;
  driftwoodStickForked: PlantModel;
  deadBush: PlantModel;
  fallenLeaf: PlantModel;
  coconut: PlantModel;
  treeHeliotrope: PlantModel;
  /** Its trunk and limbs, drawn with its bark on its own. */
  treeHeliotropeWood: PlantModel;
  groveTree: PlantModel;
  /** Its stems, limbs and roots, drawn with its bark on its own. */
  groveTreeWood: PlantModel;
  /** The grove's larger trees are old ones, of another shape: their roof, and their stems and limbs. */
  groveTreeOld: PlantModel;
  groveTreeOldWood: PlantModel;
  beachSunflower: PlantModel;
}

const SHAPE_SEED = 987654321;
// A kind reworked against its photographs gets a stream of its own, so that its shape can change
// and no other's does.
const HEDGE_SEED = 135792468;
/** The tall hedge shrub is the low one this many times as large each way (plants.ts draws it at one over this). */
export const TALL_HEDGE_GROWN = 1.8;
// 164 sprigs, eight numbers each.
const DRAWN_BY_THE_OLD_HEDGE = 1312;
const CREEPER_SEED = 864197532;
const LILY_SEED = 975318642;
const FERN_SEED = 420975318;
const PEA_SEED = 197538642;
const SPROUT_SEED = 864209753;
const SUNFLOWER_SEED = 531975864;
const SCRUB_SEED = 753186429;
const DEAD_BUSH_SEED = 642097531;
const HELIOTROPE_SEED = 318642975;
const GROVE_SEED = 642975318;
const GROVE_OLD_SEED = 186429753;
const CORDIA_SEED = 297531864;
const CORDIA_OLD_SEED = 531864297;
const PANDANUS_SEED = 753186429;
const PANDANUS_OLD_SEED = 318642975;
// (five heads, each of 22 leaves of four numbers and 4 dead ones of three)
const DRAWN_BY_THE_OLD_PANDANUS = 500;
// (counted as it ran)
const DRAWN_BY_THE_OLD_BROADLEAF = 4208;
// (counted as it ran)
const DRAWN_BY_THE_OLD_HELIOTROPE = 2928;
// (counted as it ran)
const DRAWN_BY_THE_OLD_SCRUB = 1776;
const DRAWN_BY_THE_OLD_ROSETTE = 75;
// (counted as it ran)
const DRAWN_BY_THE_OLD_CREEPER = 1611;

/**
 * The random numbers the plants' shapes and pictures are made with. Not the island's layout: the
 * same plants are built whatever the layout seed.
 */
function createShapeRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function onlyShape(full: BufferGeometry): PlantModel {
  return { full, simpler: null };
}

/** Every picture and model, made in the order that their one stream of random numbers expects. */
export function createPlantModels(scans: PlantScans): PlantModels {
  const random = createShapeRandom(SHAPE_SEED);
  const { leafAtlas, bark } = drawLeafPictures(random);
  // (what the cards of each kind that has leaves of its own are cut to)
  const naupaka = outlinesOfSprigs(createNaupakaRosette);
  const cordia = outlinesOfSprigs(createCordiaSpray);
  const pisonia = outlinesOfSprigs(createPisoniaSpray);
  // A kind reworked has a stream of its own. It was once made here from the shared stream: the
  // numbers it drew then are drawn and dropped where it stood in the order, so that the kinds
  // made after it keep their shapes until each has a stream of its own.
  const inPlaceOf = <Model>(drewSoMany: number, model: Model): Model => {
    for (let drawn = 0; drawn < drewSoMany; drawn++) random();
    return model;
  };
  return {
    leafAtlas,
    bark,
    beachShrub: inPlaceOf(
      DRAWN_BY_THE_OLD_HEDGE,
      beachShrub(createShapeRandom(HEDGE_SEED), naupaka, 1),
    ),
    beachShrubTall: beachShrub(createShapeRandom(HEDGE_SEED + 1), naupaka, TALL_HEDGE_GROWN),
    beachShrubYoung: youngBeachShrub(createShapeRandom(HEDGE_SEED + 2), naupaka),
    broadleafTree: inPlaceOf(
      DRAWN_BY_THE_OLD_BROADLEAF,
      broadleafTree(createShapeRandom(CORDIA_SEED), cordia),
    ),
    broadleafTreeWood: broadleafTreeWood(),
    broadleafTreeOld: broadleafTreeOld(createShapeRandom(CORDIA_OLD_SEED), cordia),
    broadleafTreeOldWood: broadleafTreeOldWood(),
    scrubBush: inPlaceOf(DRAWN_BY_THE_OLD_SCRUB, scrubBush(createShapeRandom(SCRUB_SEED), naupaka)),
    rosette: inPlaceOf(
      DRAWN_BY_THE_OLD_ROSETTE,
      spiderLily(() => createShapeRandom(LILY_SEED), false),
    ),
    rosetteInFlower: spiderLily(() => createShapeRandom(LILY_SEED), true),
    fern: atollFern(() => createShapeRandom(FERN_SEED)),
    peaMat: beachPea(createShapeRandom(PEA_SEED)),
    coconutSprout: coconutSprout(() => createShapeRandom(SPROUT_SEED)),
    sproutedNut: sproutedNut(),
    screwPineLeaves: inPlaceOf(
      DRAWN_BY_THE_OLD_PANDANUS,
      pandanusLeaves(createShapeRandom(PANDANUS_SEED)),
    ),
    screwPineStems: pandanusWood(),
    screwPineRoots: pandanusRoots(),
    screwPineOldLeaves: pandanusOldLeaves(createShapeRandom(PANDANUS_OLD_SEED)),
    screwPineOldStems: pandanusOldWood(),
    screwPineOldRoots: pandanusOldRoots(),
    fallenFrond: { full: fallenFrond(), simpler: fallenFrondFromAfar() },
    vineMat: inPlaceOf(DRAWN_BY_THE_OLD_CREEPER, beachCreeper(createShapeRandom(CREEPER_SEED))),
    stump: onlyShape(stump()),
    fallenTrunk: onlyShape(fallenTrunk()),
    coralLump: { full: coralLump(), simpler: coralLumpFromAfar() },
    driftwood: {
      full: driftwood(scans.driftwoodLimb, 'limb'),
      simpler: driftwoodFromAfar(scans.driftwoodLimb, 'limb'),
    },
    driftwoodLog: {
      full: driftwood(scans.driftwoodLog, 'log'),
      simpler: driftwoodFromAfar(scans.driftwoodLog, 'log'),
    },
    driftwoodStickBroken: onlyShape(driftwoodStick(scans.driftwoodSticks.broken, 'brokenStick')),
    driftwoodStickCrooked: onlyShape(driftwoodStick(scans.driftwoodSticks.crooked, 'crookedStick')),
    driftwoodStickForked: onlyShape(driftwoodStick(scans.driftwoodSticks.forked, 'forkedStick')),
    deadBush: deadBush(() => createShapeRandom(DEAD_BUSH_SEED)),
    fallenLeaf: onlyShape(createFallenPisoniaLeaf()),
    coconut: { full: coconut(), simpler: coconutFromAfar() },
    // (the kinds added since come last, so that the older ones keep the shapes they had)
    treeHeliotrope: inPlaceOf(
      DRAWN_BY_THE_OLD_HELIOTROPE,
      treeHeliotrope(createShapeRandom(HELIOTROPE_SEED), outlinesOfSprigs(createHeliotropeRosette)),
    ),
    treeHeliotropeWood: treeHeliotropeWood(),
    // (the last kind that drew from the shared stream: nothing after it needs its numbers dropped)
    groveTree: groveTree(createShapeRandom(GROVE_SEED), pisonia),
    groveTreeWood: groveTreeWood(),
    groveTreeOld: groveTreeOld(createShapeRandom(GROVE_OLD_SEED), pisonia),
    groveTreeOldWood: groveTreeOldWood(),
    beachSunflower: beachSunflower(createShapeRandom(SUNFLOWER_SEED)),
  };
}
