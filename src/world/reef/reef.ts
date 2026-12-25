import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type DataTexture,
  type IUniform,
  type Material,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import type { Random, RandomStreams } from '../../core/random';
import type { SeaReach } from '../../sea/sea-reach';
import { heightOverTriangles } from '../height-over-triangles';
import type { InstanceCells, SharedSquares } from '../instance-cells';
import type { GroundHeight, Landmarks } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import type { ReefRockTile } from '../terrain-materials';
import { worldConfig } from '../world-config';
import { createCoralShapes, type CoralShapes } from './coral-shapes';
import { CORAL_KINDS, reefConfig, type CoralKind } from './reef-config';
import { footOfAll, type Foot } from './reef-footing';
import type { TurnedCoral } from './turned-coral';
import { createCoralsFromAfar } from './coral-from-afar';
import { withoutCrowded } from './crowded-corals';
import {
  layOutReef,
  type CoralHead,
  type PlacedCoral,
  type ReefLayout,
  type ReefZones,
} from './reef-layout';
import { createReefMap } from './reef-map';
import { createCoralSurfacePicture } from './coral-surface-picture';
import { createCoralMaterial } from './reef-material';
import { createGrassBeds } from '../sea-plants/grass-beds';
import { addSeaPlants } from '../sea-plants/sea-plants';
import { seaPlantsConfig } from '../sea-plants/sea-plants-config';

// The coral reef: coral heads (great boulder corals, "bommies") scattered over the sandy floor
// in 1.3 to 7 m of water, each packed with corals of five kinds, and smaller corals on the sand
// round them; thickest off home, where it was first laid out, and thinner round the rest of the
// atoll, where each of the gardens' deep basins has a few heads and the reef's high ground a
// scatter of coral (reef-layout.ts). Everything is built from simple shapes with colours painted
// on their corners; each kind is a few models, drawn many times with their own size, turn and
// tint. Colours are dimmed by depth as the water does it: red goes first.

export interface ReefDependencies {
  /** The models, where everything goes, and how each coral is turned and tinted: a stream each. */
  randomStream: RandomStreams;
  /** What stands where on the reef, for the corals round the atoll. */
  island: ReefZones;
  groundHeight: GroundHeight;
  /** The ground's own triangles, which the corals stand on. */
  groundAsDrawn: BufferGeometry;
  /** The picture of the reef's hard floor, which its dead corals are made of too. */
  reefRock: ReefRockTile | null;
  landmarks: Landmarks;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
}

export interface Reef {
  /** How high the coral heads stand and where coral covers the rock, for the water's shader and the ground's. */
  map: DataTexture;
  /** The coral heads, which the reef fish school round. */
  heads: readonly CoralHead[];
  /** The great thickets of staghorn and stands of tables, one for each stretch of the reef: small fish hang over them, too. */
  thickets: readonly CoralHead[];
}

// How far a head, and anything else, can reach from its own middle.
const HEAD_REACH = 8;
const CORAL_REACH = 2.5;
const HEAD_CELL_SIZE = 16;
/** A head's triangles are sorted into so many squares a side, to find the few over a place. */
const HEAD_SQUARES = 32;

/** The foot of each model of each kind, in all of its shapes. */
function feetOf(shapes: Record<CoralKind, CoralShapes>): Record<CoralKind, Foot[]> {
  const feet = Object.entries(shapes).map(([kind, { shapes: usual, closeUp, fromAfar }]) => [
    kind,
    usual.map((shape, model) =>
      footOfAll([shape, closeUp?.[model] ?? shape, fromAfar?.[model] ?? shape]),
    ),
  ]);
  return Object.fromEntries(feet) as Record<CoralKind, Foot[]>;
}

/** The largest staghorn or table of each square of the reef, where it is large enough for a cloud of fish. */
function thicketsOf({ corals }: ReefLayout): CoralHead[] {
  const { side, smallest, lowestWaterOver } = reefConfig.thickets;
  const largest = new Map<string, PlacedCoral>();
  for (const coral of [...corals.stag, ...corals.table].flat()) {
    if (coral.size < smallest || coral.y + 0.7 * coral.size > -lowestWaterOver) continue;
    const square = `${Math.floor(coral.x / side)},${Math.floor(coral.z / side)}`;
    if (coral.size > (largest.get(square)?.size ?? 0)) largest.set(square, coral);
  }
  return Array.from(largest.values(), ({ x, y, z, size }) => ({
    x,
    z,
    floor: y,
    radius: 0.55 * size,
    height: 0.7 * size,
  }));
}

export function createReef(dependencies: ReefDependencies): Reef {
  const { randomStream, groundHeight, groundAsDrawn, landmarks } = dependencies;
  const { isInRock, uniforms, instanceCells, reefRock } = dependencies;
  const surfacePicture = createCoralSurfacePicture(randomStream('coral surface'));
  const coralMaterial = createCoralMaterial(uniforms, surfacePicture, { reefRock });

  const shapes = createCoralShapes(randomStream);
  const fromAfar = createCoralsFromAfar(randomStream);
  const floorAsDrawn = heightOverTriangles(groundAsDrawn, worldConfig.terrain.squares);
  const layout = layOutReef({
    random: randomStream(`reef layout ${reefConfig.layoutRoll}`),
    randomRoundAtoll: randomStream('reef round the atoll'),
    randomOfCover: randomStream('coral cover'),
    groundHeight,
    groundAsDrawn: floorAsDrawn,
    headSkins: shapes.head.shapes.map((head) => heightOverTriangles(head, HEAD_SQUARES)),
    feet: feetOf(shapes),
    isInRock,
    landmarks,
    zones: dependencies.island,
  });
  const beds = createGrassBeds({
    groundHeight,
    zones: dependencies.island,
    cover: layout.cover,
    heads: layout.heads,
  });
  const map = createReefMap(layout, beds);
  const randomOffHome = randomStream('coral turns and tints');
  const randomRoundAtoll = randomStream('turns and tints round the atoll');
  const randomOfCover = randomStream('turns and tints of the cover');

  const placed = turnAndTint(layout, (kind, model, index) =>
    index < layout.offHome[kind][model]
      ? randomOffHome
      : index < layout.beforeCover[kind][model]
        ? randomRoundAtoll
        : randomOfCover,
  );

  const heads = placed.filter(({ kind }) => kind === 'head');
  for (const model of shapes.head.shapes.keys()) {
    const { closeUp, fromAfar } = shapes.head;
    const { simplerBeyond, closeUpWithin } = reefConfig.kinds.head;
    if (closeUp === undefined || fromAfar === undefined) throw new Error('a head of one shape');
    const mesh = meshOf(
      'head coral',
      shapes.head.shapes[model],
      coralMaterial,
      heads.filter((head) => head.model === model),
    );
    if (mesh === null) continue;
    instanceCells.split(mesh, {
      kind: 'coral',
      reach: HEAD_REACH,
      shownWithin: reefConfig.headsShownWithin,
      simpler: { shape: fromAfar[model], beyond: simplerBeyond, cellSize: HEAD_CELL_SIZE },
      closeUp: { shape: closeUp[model], within: closeUpWithin },
      changesShapeIn: reefConfig.drawing.changesShapeIn,
    });
  }

  // Everything else: near the eye each kind by its own models, and further off all the kinds of a
  // square together by the few far shapes. What the sea always covers is kept apart from what it
  // does not: while the eye is over the sea that is drawn once, into the picture of what is under
  // it, and one coral that stands high had its whole square drawn a second time, onto the screen.
  const laid = placed.filter(({ kind }) => kind !== 'head');
  const others = withoutCrowded(laid);
  const farShapes = Object.values(fromAfar) as BufferGeometry[];
  const boxes = CORAL_KINDS.map((kind) =>
    shapes[kind].shapes.map((shape, model) =>
      boxOfAll([shape, shapes[kind].closeUp?.[model] ?? shape, ...farShapes]),
    ),
  );
  const isCovered = (coral: TurnedCoral) =>
    highestPoint(coral, boxes[CORAL_KINDS.indexOf(coral.kind)][coral.model]) <
    -dependencies.seaReach.alwaysUnder(coral.x, coral.z);
  for (const corals of [others.filter(isCovered), others.filter((coral) => !isCovered(coral))]) {
    drawCorals(corals);
  }

  function drawCorals(corals: readonly TurnedCoral[]): void {
    const { side, nearSide, nearWithin, shareFromAboveSea, shownWithin, smallShownWithin } =
      reefConfig.drawing;
    const sharedSquares = squaresOf(corals, side);
    const near = {
      kind: 'coral',
      reach: CORAL_REACH,
      sharedSquares,
      shareFromAboveSea,
      shownWithin: nearWithin,
    } as const;
    for (const kind of CORAL_KINDS) {
      if (kind === 'head') continue;
      const config = reefConfig.kinds[kind];
      for (const [model, shape] of shapes[kind].shapes.entries()) {
        const ofModel = corals.filter((coral) => coral.kind === kind && coral.model === model);
        const mesh = meshOf(`${kind} coral`, shape, coralMaterial, ofModel);
        if (mesh === null) continue;
        const { closeUp, fromAfar: simpler } = shapes[kind];
        instanceCells.split(mesh, {
          ...near,
          cellSize: 'nearSide' in config ? config.nearSide : nearSide,
          simpler:
            simpler === undefined || !('simplerBeyond' in config)
              ? null
              : { shape: simpler[model], beyond: config.simplerBeyond },
          closeUp:
            closeUp === undefined || !('closeUpWithin' in config)
              ? null
              : { shape: closeUp[model], within: config.closeUpWithin },
          changesShapeIn: reefConfig.drawing.changesShapeIn,
        });
      }
    }

    const isSmall = ({ kind, size }: TurnedCoral) =>
      size < reefConfig.drawing.smallUnder && kind !== 'table' && kind !== 'stag';
    const isMound = ({ kind }: TurnedCoral) => kind !== 'table' && kind !== 'stag';
    const far = [
      {
        name: 'mounds coral from afar',
        shape: fromAfar.mound,
        within: shownWithin,
        of: corals.filter((coral) => isMound(coral) && !isSmall(coral)),
      },
      {
        name: 'small coral from afar',
        shape: fromAfar.smallMound,
        within: smallShownWithin,
        of: corals.filter(isSmall),
      },
      {
        name: 'table coral from afar',
        shape: fromAfar.table,
        within: shownWithin,
        of: corals.filter(({ kind }) => kind === 'table'),
      },
      {
        name: 'stag coral from afar',
        shape: fromAfar.thicket,
        within: shownWithin,
        of: corals.filter(({ kind }) => kind === 'stag'),
      },
    ];
    for (const { name, shape, within, of } of far) {
      const mesh = meshOf(name, shape, coralMaterial, of);
      if (mesh === null) continue;
      instanceCells.split(mesh, { ...near, shownWithin: within, shownBeyond: nearWithin });
    }
  }

  addSeaPlants({
    randomStream,
    // (with those left out for want of room: the plants keep the places they had)
    corals: laid,
    groundHeight,
    floorAsDrawn,
    zones: dependencies.island,
    cover: layout.cover,
    heads: layout.heads,
    beds,
    isInRock,
    seaReach: dependencies.seaReach,
    instanceCells,
    material: createCoralMaterial(uniforms, surfacePicture, { sway: seaPlantsConfig.sway }),
  });

  return { map, heads: layout.heads, thickets: thicketsOf(layout) };
}

/** Gives every coral its turn and its tint, each from the stream of its own part of the reef. */
function turnAndTint(
  { corals }: ReefLayout,
  streamOf: (kind: CoralKind, model: number, index: number) => Random,
): TurnedCoral[] {
  const { outOfWater } = reefConfig;
  const up = new Vector3(0, 1, 0);
  const lean = new Quaternion();
  const turn = new Quaternion();
  const leanAxis = new Vector3();
  const turned: TurnedCoral[] = [];
  for (const kind of CORAL_KINDS) {
    const { tints } = reefConfig.kinds[kind];
    const isHead = kind === 'head';
    corals[kind].forEach((ofModel, model) => {
      ofModel.forEach((coral, index) => {
        const random = streamOf(kind, model, index);
        // It leans in its direction from upright, then turns about its own stem.
        leanAxis.set(Math.sin(coral.bearing), 0, -Math.cos(coral.bearing));
        lean.setFromAxisAngle(leanAxis, coral.tilt);
        turn.setFromAxisAngle(up, isHead ? coral.bearing : random() * FULL_TURN);
        lean.multiply(turn);
        const stretch = isHead ? 1 : 0.85 + random() * 0.3;
        const matrix = new Matrix4().compose(
          new Vector3(coral.x, coral.y, coral.z),
          lean,
          new Vector3(coral.size, coral.size * coral.squash * stretch, coral.size),
        );

        // The sea's dimming with depth is done in the shader, as for the sand. The tints are what
        // photographs taken under water measure, and the water between a coral and the eye now
        // takes red of its own (through-water.glsl): `outOfWater` gives them back what a few
        // metres of water take, so that from a few metres they are the photographs' colours again.
        const tintRoll = Math.floor(random() * tints.length);
        const tint = tints[(coral.tint ?? tintRoll) % tints.length];
        const brightness = 0.85 + random() * 0.25;
        const colour = new Color(
          tint[0] * brightness * outOfWater[0],
          tint[1] * brightness * outOfWater[1],
          tint[2] * brightness * outOfWater[2],
        );
        const { x, z, size } = coral;
        turned.push({ kind, model, x, z, size, matrix, colour });
      });
    });
  }
  return turned;
}

/** A mesh of so many corals of one shape, or null for none. */
function meshOf(
  name: string,
  shape: BufferGeometry,
  material: Material,
  corals: readonly TurnedCoral[],
): InstancedMesh | null {
  if (corals.length === 0) return null;
  const mesh = new InstancedMesh(shape, material, corals.length);
  mesh.name = name;
  corals.forEach(({ matrix, colour }, index) => {
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, colour);
  });
  return mesh;
}

/** The box that all the shapes of a coral's model lie in, near and far, at size 1. */
function boxOfAll(shapes: readonly BufferGeometry[]): Box3 {
  const box = new Box3();
  for (const shape of shapes) {
    shape.computeBoundingBox();
    if (shape.boundingBox !== null) box.union(shape.boundingBox);
  }
  return box;
}

/** No part of a coral is higher than this. */
function highestPoint({ matrix }: TurnedCoral, { min, max }: Box3): number {
  const at = matrix.elements;
  return (
    at[13] +
    Math.max(at[1] * min.x, at[1] * max.x) +
    Math.max(at[5] * min.y, at[5] * max.y) +
    Math.max(at[9] * min.z, at[9] * max.z)
  );
}

/** The squares of the map some corals stand in, each with the middle of all that stands in it. */
function squaresOf(corals: readonly TurnedCoral[], side: number): SharedSquares {
  const inSquare = new Map<string, Vector3[]>();
  const keyOf = (x: number, z: number) => `${Math.floor(x / side)},${Math.floor(z / side)}`;
  for (const { x, z, matrix } of corals) {
    const place = new Vector3().setFromMatrixPosition(matrix);
    const key = keyOf(x, z);
    const others = inSquare.get(key);
    if (others === undefined) inSquare.set(key, [place]);
    else others.push(place);
  }
  const squares = new Map<string, ReturnType<SharedSquares['at']>>();
  for (const [key, places] of inSquare) {
    const middle = new Vector3();
    for (const place of places) middle.add(place);
    middle.multiplyScalar(1 / places.length);
    const radius = Math.max(...places.map((place) => place.distanceTo(middle)));
    squares.set(key, { middle, radius });
  }
  return {
    side,
    at(x, z) {
      const square = squares.get(keyOf(x, z));
      if (square === undefined) throw new Error('a square with no coral in it');
      return square;
    },
  };
}
