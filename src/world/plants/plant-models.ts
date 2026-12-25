import type { BufferGeometry } from 'three';
import { randomFrom } from '../../core/random';
import { beachCreeper, beachPea } from './beach-creeper';
import { drawLeafPictures } from './leaf-atlas';
import { beachShrub, youngBeachShrub } from './naupaka-bush';
import { beachSunflower } from './beach-sunflower';
import { scrubBush } from './scrub-bush';
import {
  broadleafTree,
  broadleafTreeOld,
  broadleafTreeOldWood,
  broadleafTreeWood,
} from './cordia-tree';
import { groveTree, groveTreeOld, groveTreeOldWood, groveTreeWood } from './pisonia-tree';
import { treeHeliotrope, treeHeliotropeWood } from './heliotrope-tree';
import { pandanusLeaves, pandanusOldLeaves } from './pandanus-leaves';
import { pandanusOldRoots, pandanusOldWood, pandanusRoots, pandanusWood } from './pandanus-wood';
import { noni } from './noni';
import type { PlantModel } from './plant-shape';
import { arrowroot } from './arrowroot';
import { createCoralLump } from '../rocks/rock-shapes';
import { atollFern } from './atoll-fern';
import { bayCedar } from './bay-cedar';
import { coconutSprout, sproutedNut } from './coconut-sprouts';
import { fallenTrunk, lowStump, tallStump } from './broken-palms';
import { deadBush } from './dead-bush';
import { dryFrond, freshFrond } from './fallen-frond';
import { driftwood } from './driftwood';
import type { PlantScans } from './scans';
import { seaPurslane } from './sea-purslane';
import { spiderLily } from './spider-lily';
import { createFallenPisoniaLeaf, createPisoniaSpray } from './pisonia-leaves';
import { createCordiaSpray } from './cordia-leaves';
import { createHeliotropeRosette } from './heliotrope-leaves';
import { createNaupakaRosette } from './naupaka-leaves';
import { outlinesOfSprigs } from './sprig-outlines';
import { coconut, coconutFromAfar, emptyHusk } from './things-on-the-ground';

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
  freshFrond: PlantModel;
  vineMat: PlantModel;
  peaMat: PlantModel;
  stump: PlantModel;
  /** One snapped higher up, with a tongue of its wood standing: the larger of them. */
  stumpTall: PlantModel;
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
  /** A nut's husk that lies open and empty: the larger of the fallen nuts. */
  emptyHusk: PlantModel;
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
  arrowroot: PlantModel;
  bayCedar: PlantModel;
  seaPurslane: PlantModel;
  /** A mat of another shape, so that no two side by side are the same one turned. */
  otherSeaPurslane: PlantModel;
  noni: PlantModel;
}

const SHAPE_SEED = 987654321;
const ARROWROOT_SEED = 246801357;
const BAY_CEDAR_SEED = 579246813;
const SEA_PURSLANE_SEED = 681357924;
const OTHER_SEA_PURSLANE_SEED = 792468135;
const NONI_SEED = 813579246;
// A kind reworked against its photographs gets a stream of its own, so that its shape can change
// and no other's does.
const HEDGE_SEED = 135792468;
/** The tall hedge shrub is the low one this many times as large each way (kind-meshes.ts draws it at one over this). */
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
const STUMP_SEED = 409753186;
const HUSK_SEED = 753186204;
const FRESH_FROND_SEED = 975318420;
const FALLEN_TRUNK_SEED = 753186420;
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

function onlyShape(full: BufferGeometry): PlantModel {
  return { full, simpler: null };
}

/** Every picture and model, made in the order that their one stream of random numbers expects. */
export function createPlantModels(scans: PlantScans): PlantModels {
  const random = randomFrom(SHAPE_SEED);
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
    beachShrub: inPlaceOf(DRAWN_BY_THE_OLD_HEDGE, beachShrub(randomFrom(HEDGE_SEED), naupaka, 1)),
    beachShrubTall: beachShrub(randomFrom(HEDGE_SEED + 1), naupaka, TALL_HEDGE_GROWN),
    beachShrubYoung: youngBeachShrub(randomFrom(HEDGE_SEED + 2), naupaka),
    broadleafTree: inPlaceOf(
      DRAWN_BY_THE_OLD_BROADLEAF,
      broadleafTree(randomFrom(CORDIA_SEED), cordia),
    ),
    broadleafTreeWood: broadleafTreeWood(),
    broadleafTreeOld: broadleafTreeOld(randomFrom(CORDIA_OLD_SEED), cordia),
    broadleafTreeOldWood: broadleafTreeOldWood(),
    scrubBush: inPlaceOf(DRAWN_BY_THE_OLD_SCRUB, scrubBush(randomFrom(SCRUB_SEED), naupaka)),
    rosette: inPlaceOf(
      DRAWN_BY_THE_OLD_ROSETTE,
      spiderLily(() => randomFrom(LILY_SEED), false),
    ),
    rosetteInFlower: spiderLily(() => randomFrom(LILY_SEED), true),
    fern: atollFern(() => randomFrom(FERN_SEED)),
    peaMat: beachPea(randomFrom(PEA_SEED)),
    coconutSprout: coconutSprout(() => randomFrom(SPROUT_SEED)),
    sproutedNut: sproutedNut(),
    screwPineLeaves: inPlaceOf(
      DRAWN_BY_THE_OLD_PANDANUS,
      pandanusLeaves(randomFrom(PANDANUS_SEED)),
    ),
    screwPineStems: pandanusWood(),
    screwPineRoots: pandanusRoots(),
    screwPineOldLeaves: pandanusOldLeaves(randomFrom(PANDANUS_OLD_SEED)),
    screwPineOldStems: pandanusOldWood(),
    screwPineOldRoots: pandanusOldRoots(),
    fallenFrond: dryFrond(),
    freshFrond: freshFrond(randomFrom(FRESH_FROND_SEED)),
    vineMat: inPlaceOf(DRAWN_BY_THE_OLD_CREEPER, beachCreeper(randomFrom(CREEPER_SEED))),
    stump: lowStump(() => randomFrom(STUMP_SEED)),
    stumpTall: tallStump(() => randomFrom(STUMP_SEED + 1)),
    fallenTrunk: fallenTrunk(() => randomFrom(FALLEN_TRUNK_SEED)),
    coralLump: createCoralLump(),
    driftwood: driftwood(scans.driftwoodLimb, 'limb'),
    driftwoodLog: driftwood(scans.driftwoodLog, 'log'),
    driftwoodStickBroken: driftwood(scans.driftwoodSticks.broken, 'brokenStick'),
    driftwoodStickCrooked: driftwood(scans.driftwoodSticks.crooked, 'crookedStick'),
    driftwoodStickForked: driftwood(scans.driftwoodSticks.forked, 'forkedStick'),
    deadBush: deadBush(() => randomFrom(DEAD_BUSH_SEED)),
    fallenLeaf: onlyShape(createFallenPisoniaLeaf()),
    coconut: { full: coconut(), simpler: coconutFromAfar() },
    emptyHusk: emptyHusk(() => randomFrom(HUSK_SEED)),
    // (the kinds added since come last, so that the older ones keep the shapes they had)
    treeHeliotrope: inPlaceOf(
      DRAWN_BY_THE_OLD_HELIOTROPE,
      treeHeliotrope(randomFrom(HELIOTROPE_SEED), outlinesOfSprigs(createHeliotropeRosette)),
    ),
    treeHeliotropeWood: treeHeliotropeWood(),
    // (the last kind that drew from the shared stream: nothing after it needs its numbers dropped)
    groveTree: groveTree(randomFrom(GROVE_SEED), pisonia),
    groveTreeWood: groveTreeWood(),
    groveTreeOld: groveTreeOld(randomFrom(GROVE_OLD_SEED), pisonia),
    groveTreeOldWood: groveTreeOldWood(),
    beachSunflower: beachSunflower(randomFrom(SUNFLOWER_SEED)),
    arrowroot: arrowroot(() => randomFrom(ARROWROOT_SEED)),
    bayCedar: bayCedar(() => randomFrom(BAY_CEDAR_SEED)),
    seaPurslane: seaPurslane(() => randomFrom(SEA_PURSLANE_SEED)),
    otherSeaPurslane: seaPurslane(() => randomFrom(OTHER_SEA_PURSLANE_SEED)),
    noni: noni(() => randomFrom(NONI_SEED)),
  };
}
