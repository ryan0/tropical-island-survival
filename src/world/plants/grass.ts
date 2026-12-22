import {
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type IUniform,
  type MeshLambertMaterial,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import type { Random } from '../../core/random';
import type { InstanceCells } from '../instance-cells';
import type { NearInstances } from '../near-instances';
import type { SeaReach } from '../../sea/sea-reach';
import type { StandingRoom } from '../standing-room';
import type { TussockStands } from '../tree-cover-map';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import { bladesInItsColours } from './grass-blades';
import { grassConfig, TUFT_KINDS, type TuftKind } from './grass-config';
import { drawSeaGrass, drawTussockOnCards, roomOfTussock } from './grass-pictures';
import { drawAmount, placeSeaGrass, placeTufts, type Tuft } from './grass-placement';
import {
  cardDirections,
  createCrossedCards,
  createSwayingBlades,
  createSwayingMaterial,
  createTussock,
  createTussocksCards,
} from './grass-shapes';

// Grass: short turf, taller grass with seed heads and dune grass on land, and beds of sea grass
// in the lagoon. Every tuft is a few crossed cards bearing a picture of its kind, bent by the
// wind. All of it takes its numbers from one stream, in this order: the pictures of the three
// kinds on land, where their tufts go, how each tuft is turned and sized, and then the same
// again for the sea grass.

export interface GrassDependencies {
  /** The grass's own stream of random numbers. */
  random: Random;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** The middle of the sandbank in the lagoon, which has grass of its own. */
  sandbank: Point;
  /** Whether a point is inside a rock or within `margin` of one: no grass grows there. */
  isInRock: IsInRock;
  /** Whether the grove of tall trees stands over a point: no grass grows in its shade. */
  isUnderGrove: (x: number, z: number) => boolean;
  /** The uniforms every shader shares; the grass reads uTime and uWind when it is first drawn. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
  /** Draws a tuft's every blade for the few tufts nearest the eye. */
  nearInstances: NearInstances;
  /** What stands where: no tuft grows inside a shrub or a trunk. */
  standingRoom: StandingRoom;
  /** How high the sea ever reaches at a place: no tuft roots where it does. */
  seaReach: SeaReach;
  /** The sheet of scanned blades a tussock's blades wear (grass-blades.ts). */
  bladesSheet: HTMLImageElement;
}

interface Look {
  /** How far across its tussock is, at size 1 (m). */
  across: number;
  shape: BufferGeometry;
  material: MeshLambertMaterial;
  /** A tussock of blades, drawn over its cards for the few tufts nearest the eye. */
  tussock: {
    shape: BufferGeometry;
    material: MeshLambertMaterial;
    reachShare: { value: number };
    reachShareEased: { value: number };
  };
}

const NUMBERS_THE_PAINTED_PICTURES_TOOK = 1638;

/** For leaf-light.ts, which needs a different name for each material. */
const MATERIAL_NAMES: Record<TuftKind, string> = {
  turf: 'turf',
  seedHeads: 'seed-head grass',
  dune: 'dune grass',
};

/** A tuft standing at x, y, z, turned about the upright and scaled. */
function tuftMatrix(x: number, y: number, z: number, turn: number, scale: Vector3): Matrix4 {
  const turned = new Quaternion().setFromEuler(new Euler(0, turn, 0));
  return new Matrix4().compose(new Vector3(x, y, z), turned, scale);
}

function addTufts(
  dependencies: GrassDependencies,
  kind: TuftKind,
  look: Look,
  tufts: readonly Tuft[],
  stands: TussockStands[],
): void {
  if (tufts.length === 0) return;
  const { random, isInRock, instanceCells } = dependencies;
  const { heightShare, sunk, colourScale, clearOfRocks, reach, shownWithin } = grassConfig.tufts;
  const mesh = new InstancedMesh(look.shape, look.material, tufts.length);
  mesh.name = `grass-${kind}`;
  let standing = 0;
  for (const tuft of tufts) {
    const { x, z, size, colour } = tuft;
    const turn = random() * FULL_TURN;
    const height = size * drawAmount(random, heightShare);
    // None inside a rock. (One there has drawn its numbers all the same, so that the others
    // stand as they did; it was once kept at no size, a matrix of noughts, for which three.js's
    // shader divides by nought in turning the normal.)
    // And none inside a shrub or a trunk (standing-room.ts): its blades came up through the hedge.
    // (nor against one: a tussock's blades lie out a hand and more from its foot, and one
    // rooted at a log's edge or a trunk's foot grew through it)
    const liesOut = grassConfig.tufts.keepsFromWood * size;
    if (isInRock(x, z, clearOfRocks) || dependencies.standingRoom.isTakenAt(x, z, liesOut)) {
      continue;
    }
    // And none where the sea reaches, which grass does not root in. (A handful of dune tufts
    // low on a steep beach had every tussock of the kind drawn a second time each frame, into
    // the picture of what is under the sea: sea/under-water-picture.ts sorts a kind by every
    // place it stands at.)
    if (tuft.ground - sunk <= dependencies.seaReach.clearAbove(x, z)) continue;
    const scale = new Vector3(size, height, size);
    mesh.setMatrixAt(standing, tuftMatrix(x, tuft.ground - sunk, z, turn, scale));
    const [red, green, blue] = colour;
    mesh.setColorAt(
      standing,
      new Color(red * colourScale[0], green * colourScale[1], blue * colourScale[2]),
    );
    // (the turf's stand so thick under the trees that their shades together darkened its whole floor)
    if (kind !== 'turf') stands.push({ x, z, reach: (look.across / 2) * size });
    standing++;
  }
  mesh.count = standing;
  mesh.receiveShadow = true;
  dependencies.nearInstances.add(
    {
      kind: 'plants',
      ...look.tussock,
      most: grassConfig[kind].tussock.drawnFor,
      within: grassConfig.tufts.tussocksWithin,
      receivesShadow: true,
    },
    mesh,
  );
  instanceCells.split(mesh, { kind: 'plants', reach, shownWithin });
}

function addSeaGrass(dependencies: GrassDependencies): void {
  const { random, uniforms, instanceCells } = dependencies;
  const config = grassConfig.seaGrass;
  const { colour, dimming } = config;
  const picture = drawSeaGrass(random);
  const spots = placeSeaGrass(dependencies);
  const mesh = new InstancedMesh(
    createCrossedCards(config.cards),
    createSwayingMaterial(picture, config.sway, 'sea grass', uniforms),
    Math.max(1, spots.length),
  );
  spots.forEach((spot, index) => {
    const turn = random() * FULL_TURN;
    const size = drawAmount(random, config.size);
    const width = size * config.widthShare;
    const scale = new Vector3(width, size * drawAmount(random, config.heightShare), width);
    mesh.setMatrixAt(index, tuftMatrix(spot.x, spot.floor - config.sunk, spot.z, turn, scale));
    const depth = -spot.floor;
    const shade = (i: 0 | 1 | 2) =>
      (colour.least[i] + random() * colour.spread[i]) * Math.exp(-depth * dimming[i]);
    mesh.setColorAt(index, new Color(shade(0), shade(1), shade(2)));
  });
  mesh.count = spots.length;
  instanceCells.split(mesh, {
    kind: 'plants',
    reach: config.reach,
    shownWithin: config.shownWithin,
  });
}

/** Returns where its tussocks stand, for the shade they lay on the ground (tree-cover-map.ts). */
export function createGrass(dependencies: GrassDependencies): TussockStands[] {
  const { random, uniforms } = dependencies;
  // The grass's one stream gave its first numbers to the three pictures it painted of its
  // tufts. They are drawn from the tussocks now and take none: those numbers are passed over,
  // so that every tuft stands where it did.
  for (let passed = 0; passed < NUMBERS_THE_PAINTED_PICTURES_TOOK; passed++) random();
  const lookOf = (kind: TuftKind): Look => {
    // (how far the kind's pool of tussocks reaches, near-instances.ts; and the same by degrees,
    // by which its cards and its tussocks change places)
    const reachShare = { value: 1 };
    const reachShareEased = { value: 1 };
    const changesPlaces = {
      between: [grassConfig.tufts.tussocksAlone, grassConfig.tufts.tussocksWithin],
      reachShare: reachShareEased,
      cameraPosition: uniforms.uCameraPosition,
    } as const;
    // A tuft's cards are a picture of its own tussock of blades, and as large as it is.
    const tussock = createTussock(kind, grassConfig[kind].cards, grassConfig[kind].tussock);
    const blades = bladesInItsColours(
      dependencies.bladesSheet,
      grassConfig[kind].tussock.green,
      grassConfig[kind].tussock.straw,
    );
    const room = roomOfTussock(tussock);
    const { count } = grassConfig[kind].cards;
    return {
      across: room.across,
      shape: createTussocksCards({ count, width: room.across, height: room.tall }),
      material: createSwayingMaterial(
        drawTussockOnCards(tussock, blades, room, cardDirections(count)),
        grassConfig[kind].sway,
        MATERIAL_NAMES[kind],
        uniforms,
        changesPlaces,
      ),
      tussock: {
        shape: tussock,
        material: createSwayingBlades(
          blades,
          grassConfig[kind].sway,
          `${MATERIAL_NAMES[kind]}, its blades`,
          uniforms,
          changesPlaces,
        ),
        reachShare,
        reachShareEased,
      },
    };
  };
  const looks: Record<TuftKind, Look> = {
    turf: lookOf('turf'),
    seedHeads: lookOf('seedHeads'),
    dune: lookOf('dune'),
  };

  const tufts = placeTufts(dependencies);
  const stands: TussockStands[] = [];
  for (const kind of TUFT_KINDS) addTufts(dependencies, kind, looks[kind], tufts[kind], stands);
  addSeaGrass(dependencies);
  return stands;
}
