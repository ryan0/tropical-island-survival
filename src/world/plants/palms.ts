import {
  Color,
  InstancedMesh,
  type BufferGeometry,
  type CanvasTexture,
  type IUniform,
  type Matrix4,
} from 'three';
import { type Triple, between } from '../../core/maths';
import { ofItsOwn, type Random } from '../../core/random';
import { mixed } from '../../core/triples';
import type { SeaReach } from '../../sea/sea-reach';
import type { InstanceCells } from '../instance-cells';
import type { Crown } from '../tree-cover-map';
import { turnedOffTheTrunks } from './fronds-off-the-trunks';
import { createFrondMesh, growFronds, growYoungFronds } from './palm-fronds';
import { frondsLook, trunksLook, type PalmLooks } from './palm-looks';
import { DRAWN_BY_THE_PAINTED_BARK, paintFrondPicture } from './palm-pictures';
import { formsOf, placingClearOfEachOther, roomOf, type Palm } from './palm-placed';
import { createFrondShape, createTrunkShape } from './palm-shapes';
import {
  findSpots,
  findYoungSpots,
  type PalmGround,
  type PalmSpot,
  type YoungPlanting,
} from './palm-spots';
import { frondsConfig } from './palm-fronds-config';
import { palmsConfig, TRUNK_KINDS, type TrunkConfig, type TrunkKind } from './palms-config';
import type { PlantPhotographs } from './photographs';

// Coconut palms: four shapes of trunk (ordinary, tall and slender, leaning out over the beach,
// young and short), each palm with its own size and lean, and a crown of feathery fronds that
// sway in the wind. Everything takes its numbers from the palms' one stream in a fixed order -
// the pictures, where the palms stand, then each palm and its fronds - so changing what one of
// them draws moves everything after it.
export interface PalmsDependencies extends PalmGround {
  /** The palms' own stream of random numbers. */
  random: Random;
  /** The young palms' own, so that the grown ones stand as they did before there were any. */
  youngRandom: Random;
  /** And that of the palms away from home, for the same reason. */
  awayRandom: Random;
  /** And that of the fronds added to every crown since (palm-fronds-config.ts, `fromThePalmsStream`). */
  addedFrondsRandom: Random;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
  /** The uniforms every shader shares; the fronds read uTime and uWind when they are first drawn. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
  /** The most anisotropic filtering the graphics card offers. */
  maxAnisotropy: number;
  /** The bark is cut from a photograph. */
  photographs: PlantPhotographs;
}

export interface Palms {
  /** The bark, also a palm stump's: it is laid as palms-config.ts says, so many times along and round. */
  barkPicture: CanvasTexture;
  /** Every palm's crown as it lies over the ground, for the litter under it. */
  crowns: Crown[];
  /** Where each palm's fronds spring from (x, y, z). */
  hearts: Triple[];
}

/** The fronds of all the palms, in one mesh, and how many each palm has, in the order they were added to it. */
interface FrondsOfAll {
  mesh: InstancedMesh;
  ofEach: number[];
}

interface Trunk {
  /** For the palms within a few metres: round enough to have no corners. */
  closeUpShape: BufferGeometry;
  shape: BufferGeometry;
  simplerShape: BufferGeometry;
  /** Where each palm of this kind stands, how it is turned and how big it is. */
  palms: Matrix4[];
  /** Each one's own cast of bark. */
  tints: Color[];
}

function createTrunk(trunk: TrunkConfig): Trunk {
  const { closeUp, full, simpler } = palmsConfig.trunkDetail;
  return {
    closeUpShape: createTrunkShape(trunk, closeUp),
    shape: createTrunkShape(trunk, full),
    simplerShape: createTrunkShape(trunk, simpler),
    palms: [],
    tints: [],
  };
}

/** A palm's own cast of bark, by where it stands. */
function barkTint(x: number, z: number): Color {
  const { lightness, cool, warm } = palmsConfig.bark.fromPalmToPalm;
  const light = between(lightness, ofItsOwn(x, z, 1));
  const [red, green, blue] = mixed(cool, warm, ofItsOwn(x, z, 2));
  return new Color(light * red, light * green, light * blue);
}

const crownOver = ({ crown, crownSize, size }: Palm, { x, z }: PalmSpot): Crown => ({
  x: crown.x,
  z: crown.z,
  reach: frondsConfig.length * size * crownSize,
  kind: 'palm',
  foot: { x, z, radius: palmsConfig.footRadius * size },
});

export function createPalms(dependencies: PalmsDependencies): Palms {
  const { random, youngRandom, awayRandom, addedFrondsRandom, standingRoom, uniforms } =
    dependencies;
  const { photographs, maxAnisotropy } = dependencies;
  const { trunks, young, away } = palmsConfig;

  const frondLook = frondsLook(paintFrondPicture(random, maxAnisotropy), uniforms);
  for (let drawn = 0; drawn < DRAWN_BY_THE_PAINTED_BARK; drawn++) random();
  const { trunks: trunkLook, barkPicture } = trunksLook(photographs, uniforms, maxAnisotropy);

  const spots = findSpots(random, awayRandom, dependencies);
  const trunksByKind: Record<TrunkKind, Trunk> = {
    ordinary: createTrunk(trunks.ordinary),
    tall: createTrunk(trunks.tall),
    leaning: createTrunk(trunks.leaning),
    young: createTrunk(trunks.young),
  };
  // (room for every young palm there may be: how many there are is known once the grown stand)
  const room =
    spots.length * frondsConfig.perPalm + (young.count + away.young.count) * young.fronds;
  const all: FrondsOfAll = {
    mesh: createFrondMesh(createFrondShape(frondsConfig.piecesFromAfar), frondLook.material, room),
    ofEach: [],
  };

  const crowns: Crown[] = [];
  const hearts: Triple[] = [];
  const palms: Palm[] = [];
  const forms = formsOf(spots);
  const placePalm = placingClearOfEachOther();
  spots.forEach((spot, index) => {
    const itsRandom = spot.isAway ? awayRandom : random;
    const palm = placePalm(itsRandom, spot, index, forms[index]);
    if (spot.isLeftOut) {
      growFronds(itsRandom, addedFrondsRandom, palm, null);
      return;
    }
    standingRoom.take(roomOf(palm, spot));
    trunksByKind[palm.kind].palms.push(palm.matrix);
    trunksByKind[palm.kind].tints.push(barkTint(spot.x, spot.z));
    hearts.push([palm.crown.x, palm.crown.y, palm.crown.z]);
    crowns.push(crownOver(palm, spot));
    const frondsBefore = all.mesh.count;
    growFronds(itsRandom, addedFrondsRandom, palm, all.mesh);
    all.ofEach.push(all.mesh.count - frondsBefore);
    palms.push(palm);
  });
  turnedOffTheTrunks(all.mesh, palms, all.ofEach);

  const standing = spots.filter((spot) => !spot.isLeftOut);
  const underThoseOfHome = standing.filter((spot) => !spot.isAway);
  const underTheRest = standing.filter((spot) => spot.isAway);
  const youngPlantings: YoungPlanting[] = [
    { ...young, random: youngRandom, under: underThoseOfHome, larger: 1 },
    { ...away.young, random: awayRandom, under: underTheRest },
  ];
  for (const planting of youngPlantings) {
    for (const spot of findYoungSpots(planting, standing, dependencies)) {
      growYoungFronds(planting.random, spot, planting.larger, all.mesh);
      all.ofEach.push(young.fronds);
    }
  }

  for (const kind of TRUNK_KINDS) handOverTrunks(trunksByKind[kind], trunkLook, dependencies);
  handOverFronds(all, frondLook, dependencies);
  return { barkPicture, crowns, hearts };
}

type DrawnBy = Pick<PalmsDependencies, 'instanceCells' | 'seaReach'>;

const seaMayReach =
  ({ seaReach }: DrawnBy) =>
  (x: number, y: number, z: number) =>
    y <= seaReach.clearAbove(x, z);

/** Gives all the trunks of a shape to what draws them square by square (instance-cells.ts). */
function handOverTrunks(
  { closeUpShape, shape, simplerShape, palms, tints }: Trunk,
  { material, shadowMaterial }: PalmLooks['trunks'],
  drawnBy: DrawnBy,
): void {
  if (palms.length === 0) return;
  const mesh = new InstancedMesh(shape, material, palms.length);
  mesh.name = 'palmTrunk';
  palms.forEach((palm, i) => {
    mesh.setMatrixAt(i, palm);
    mesh.setColorAt(i, tints[i]);
  });
  mesh.castShadow = true;
  mesh.customDepthMaterial = shadowMaterial;
  // (a trunk under the canopy is in its shade: taking none, the palms' trunks stood out
  // "overly bright" there, 7 December 2026)
  mesh.receiveShadow = true;
  const { trunksReach, simplerBeyond, closeUpWithin } = palmsConfig;
  drawnBy.instanceCells.split(mesh, {
    kind: 'plants',
    plantByPlant: { maySeaReach: seaMayReach(drawnBy), blown: 'stirred' },
    reach: trunksReach,
    simpler: { shape: simplerShape, beyond: simplerBeyond },
    closeUp: { shape: closeUpShape, within: closeUpWithin },
  });
}

/** And all the fronds, each crown's together. */
function handOverFronds(
  { mesh, ofEach }: FrondsOfAll,
  { shadowMaterial }: PalmLooks['fronds'],
  drawnBy: DrawnBy,
): void {
  mesh.name = 'palmFronds';
  mesh.castShadow = true;
  mesh.customDepthMaterial = shadowMaterial;
  const { reach, simplerBeyond, acrossTheLagoonBeyond, onTheFarShoreBeyond } = palmsConfig;
  drawnBy.instanceCells.split(mesh, {
    kind: 'plants',
    plantByPlant: {
      maySeaReach: seaMayReach(drawnBy),
      instancesOfEach: ofEach,
      blown: 'about its origin',
    },
    reach,
    simpler: {
      shape: createFrondShape(frondsConfig.piecesAcrossTheLagoon),
      beyond: acrossTheLagoonBeyond,
    },
    farther: {
      shape: createFrondShape(frondsConfig.piecesOnTheFarShore),
      beyond: onTheFarShoreBeyond,
    },
    closeUp: { shape: createFrondShape(frondsConfig.pieces), within: simplerBeyond },
  });
}
