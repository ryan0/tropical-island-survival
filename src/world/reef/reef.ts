import {
  Color,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type DataTexture,
  type IUniform,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import type { RandomStreams } from '../../core/random';
import { heightOverTriangles } from '../height-over-triangles';
import type { InstanceCells } from '../instance-cells';
import type { GroundHeight, Landmarks } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import { worldConfig } from '../world-config';
import { createCoralShapes, type CoralShapes } from './coral-shapes';
import { CORAL_KINDS, reefConfig, type CoralKind } from './reef-config';
import { footOfAll, type Foot } from './reef-footing';
import { layOutReef, type CoralHead, type ReefZones } from './reef-layout';
import { createReefMap } from './reef-map';
import { createCoralSurfacePicture } from './coral-surface-picture';
import { createCoralMaterial } from './reef-material';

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
  landmarks: Landmarks;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
}

export interface Reef {
  /** How high the coral heads stand, for the water's shader and the sand's. */
  map: DataTexture;
  /** The coral heads, which the reef fish school round. */
  heads: readonly CoralHead[];
}

// How far a head, and anything else, can reach from its own middle.
const HEAD_REACH = 8;
const CORAL_REACH = 2.5;
// (small squares, so that few corals are drawn with their full shapes further off than those are for)
const CELL_SIZE = 16;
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

export function createReef(dependencies: ReefDependencies): Reef {
  const { randomStream, groundHeight, groundAsDrawn, landmarks } = dependencies;
  const { isInRock, uniforms, instanceCells } = dependencies;
  const coralMaterial = createCoralMaterial(
    uniforms,
    createCoralSurfacePicture(randomStream('coral surface')),
  );

  const shapes = createCoralShapes(randomStream);
  const layout = layOutReef({
    random: randomStream(`reef layout ${reefConfig.layoutRoll}`),
    randomRoundAtoll: randomStream('reef round the atoll'),
    randomOfStands: randomStream('reef stands'),
    groundHeight,
    groundAsDrawn: heightOverTriangles(groundAsDrawn, worldConfig.terrain.squares),
    headSkins: shapes.head.shapes.map((head) => heightOverTriangles(head, HEAD_SQUARES)),
    feet: feetOf(shapes),
    isInRock,
    landmarks,
    zones: dependencies.island,
  });
  const map = createReefMap(layout.heads);
  const randomOffHome = randomStream('coral turns and tints');
  const randomRoundAtoll = randomStream('turns and tints round the atoll');
  const randomOfStands = randomStream('turns and tints of the stands');

  const { outOfWater } = reefConfig;
  const up = new Vector3(0, 1, 0);
  const matrix = new Matrix4();
  const lean = new Quaternion();
  const turn = new Quaternion();
  const leanAxis = new Vector3();
  const scale = new Vector3();
  const position = new Vector3();
  const colour = new Color();
  for (const kind of CORAL_KINDS) {
    const config = reefConfig.kinds[kind];
    const isHead = kind === 'head';
    const { fromAfar, closeUp } = shapes[kind];

    layout.corals[kind].forEach((corals, model) => {
      if (corals.length === 0) return;

      const mesh = new InstancedMesh(shapes[kind].shapes[model], coralMaterial, corals.length);
      mesh.name = `${kind} coral`;
      corals.forEach((coral, index) => {
        // (The reef off home keeps the stream it always had, in the order it always had: the
        // corals round the rest of the atoll change no turn or tint of it.)
        const random =
          index < layout.offHome[kind][model]
            ? randomOffHome
            : index < layout.beforeStands[kind][model]
              ? randomRoundAtoll
              : randomOfStands;
        // It leans in its direction from upright, then turns about its own stem.
        leanAxis.set(Math.sin(coral.bearing), 0, -Math.cos(coral.bearing));
        lean.setFromAxisAngle(leanAxis, coral.tilt);
        turn.setFromAxisAngle(up, isHead ? coral.bearing : random() * FULL_TURN);
        lean.multiply(turn);
        const stretch = isHead ? 1 : 0.85 + random() * 0.3;
        scale.set(coral.size, coral.size * coral.squash * stretch, coral.size);
        matrix.compose(position.set(coral.x, coral.y, coral.z), lean, scale);
        mesh.setMatrixAt(index, matrix);

        // The sea's dimming with depth is done in the shader, as for the sand. The tints are what
        // photographs taken under water measure, and the water between a coral and the eye now
        // takes red of its own (through-water.glsl): `outOfWater` gives them back what a few
        // metres of water take, so that from a few metres they are the photographs' colours again.
        const tintRoll = Math.floor(random() * config.tints.length);
        const tint = config.tints[(coral.tint ?? tintRoll) % config.tints.length];
        const brightness = 0.85 + random() * 0.25;
        colour.setRGB(
          tint[0] * brightness * outOfWater[0],
          tint[1] * brightness * outOfWater[1],
          tint[2] * brightness * outOfWater[2],
        );
        mesh.setColorAt(index, colour);
      });
      instanceCells.split(mesh, {
        kind: 'coral',
        reach: isHead ? HEAD_REACH : CORAL_REACH,
        shownWithin: isHead ? reefConfig.headsShownWithin : reefConfig.coralsShownWithin,
        simpler:
          fromAfar === undefined || !('simplerBeyond' in config)
            ? null
            : { shape: fromAfar[model], beyond: config.simplerBeyond, cellSize: CELL_SIZE },
        closeUp:
          closeUp === undefined || !('closeUpWithin' in config)
            ? null
            : { shape: closeUp[model], within: config.closeUpWithin },
      });
    });
  }

  return { map, heads: layout.heads };
}
