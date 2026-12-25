import type { BufferGeometry, DataTexture, IUniform } from 'three';
import { letThePageAnswer } from '../../core/let-the-page-answer';
import type { RandomStreams } from '../../core/random';
import type { SeaReach } from '../../sea/sea-reach';
import { heightOverTriangles } from '../height-over-triangles';
import type { InstanceCells } from '../instance-cells';
import type { GroundHeight, Landmarks } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import { createGrassBeds } from '../sea-plants/grass-beds';
import { addSeaPlants } from '../sea-plants/sea-plants';
import { seaPlantsConfig } from '../sea-plants/sea-plants-config';
import type { ReefRockTile } from '../terrain-materials';
import { worldConfig } from '../world-config';
import { createCoralsFromAfar } from './coral-from-afar';
import type { CoralHead } from './coral-heads';
import { ofEachKind, type CoralKind } from './coral-kinds';
import { createCoralShapes, type CoralShapes } from './coral-shapes';
import { createCoralSurfacePicture } from './coral-surface-picture';
import { withoutCrowded } from './crowded-corals';
import { drawCorals } from './draw-corals';
import { reefConfig } from './reef-config';
import { footOfAll, type Foot } from './reef-footing';
import { layOutReef, type ReefZones } from './reef-layout';
import { createReefMap } from './reef-map';
import { createCoralMaterial } from './reef-material';
import { findThickets } from './thickets';
import { turnAndTint } from './turned-coral';

// The coral reef, from its models to its meshes: every kind of coral is a few models
// (coral-shapes.ts), painted on their corners and drawn many times (draw-corals.ts), each coral
// where reef-layout.ts puts it, with its own size, turn and tint (turned-coral.ts). What grows
// between them is the sea plants' (world/sea-plants/), which stand by where the corals are.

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

/** A head's triangles are sorted into so many squares a side, to find the few over a place. */
const HEAD_SQUARES = 32;

/** The foot of each model of each kind, in all of its shapes. */
function feetOf(shapes: Record<CoralKind, CoralShapes>): Record<CoralKind, Foot[]> {
  return ofEachKind((kind) => {
    const { usual, closeUp, simpler } = shapes[kind];
    return usual.map((shape, model) =>
      footOfAll([shape, closeUp?.[model] ?? shape, simpler?.[model] ?? shape]),
    );
  });
}

/** (In stretches, for it is the longest part of the start.) */
export async function createReef(dependencies: ReefDependencies): Promise<Reef> {
  const { randomStream, island: zones, groundHeight, groundAsDrawn, landmarks } = dependencies;
  const { isInRock, uniforms, instanceCells, reefRock, seaReach } = dependencies;
  const shapes = createCoralShapes(randomStream);
  const floorAsDrawn = heightOverTriangles(groundAsDrawn, worldConfig.terrain.squares);

  await letThePageAnswer();
  const { heads, corals, cover } = layOutReef({
    randomOf: {
      offHome: randomStream(`reef layout ${reefConfig.layoutRoll}`),
      inBasins: randomStream('reef round the atoll'),
      cover: randomStream('coral cover'),
    },
    groundHeight,
    groundAsDrawn: floorAsDrawn,
    headSkins: shapes.head.usual.map((head) => heightOverTriangles(head, HEAD_SQUARES)),
    feet: feetOf(shapes),
    isInRock,
    landmarks,
    zones,
  });
  const turned = turnAndTint(corals, {
    offHome: randomStream('coral turns and tints'),
    inBasins: randomStream('turns and tints round the atoll'),
    cover: randomStream('turns and tints of the cover'),
  });
  const beds = createGrassBeds({ groundHeight, zones, cover, heads });

  await letThePageAnswer();
  const surfacePicture = createCoralSurfacePicture(randomStream('coral surface'));
  drawCorals({
    corals: withoutCrowded(turned),
    shapes,
    shapesFromAfar: createCoralsFromAfar(randomStream),
    material: createCoralMaterial(uniforms, surfacePicture, { reefRock }),
    instanceCells,
    seaReach,
  });
  await letThePageAnswer();
  addSeaPlants({
    randomStream,
    // (with those left out for want of room: the plants keep the places they had)
    corals: turned.filter(({ kind }) => kind !== 'head'),
    groundHeight,
    floorAsDrawn,
    zones,
    cover,
    heads,
    beds,
    isInRock,
    seaReach,
    instanceCells,
    material: createCoralMaterial(uniforms, surfacePicture, { sway: seaPlantsConfig.sway }),
  });

  return {
    map: createReefMap({ heads, corals, cover }, beds),
    heads,
    thickets: findThickets(corals),
  };
}
