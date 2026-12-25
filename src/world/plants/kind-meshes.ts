import { Color, InstancedMesh, Matrix4, Vector3, type Quaternion } from 'three';
import type { InstanceCells } from '../instance-cells';
import type { NearInstances } from '../near-instances';
import type { SeaReach } from '../../sea/sea-reach';
import type { PlantKind, PlantPart } from './plant-kind';
import type { PlantModel } from './plant-models';
import { plantsConfig, type PlantKindConfig } from './plants-config';
import { SPRIG_CELL_SHOWS } from './rosette-pictures';

// The meshes a kind of plant is drawn with, one for each of its parts and one more for the larger
// model of a part that has one: filled plant by plant as the kind is planted, and then given to
// what draws them square by square (instance-cells.ts, near-instances.ts).

// The side of the squares a kind is cut into that names none. All of a square is drawn with its
// full shape while any of it is near enough for that, so a square's own size is how much further
// off than `simplerBeyond` the full shape goes on being drawn: at 32 m a spider lily's, meant for
// within 14 m, was drawn 50 m off, and a frame had a sixth more triangles for no more to see.
const CELL_SIZE = 14;

/** One mesh of a kind being planted: which of the kind it draws, and how. */
export interface KindMesh {
  mesh: InstancedMesh;
  model: PlantModel;
  part: PlantPart;
  takes: (size: number) => boolean;
  /** Its model is this many times the size the kind's usual one is. */
  grown: number;
  planted: number;
}

export function meshesOf({ name, parts }: PlantKind, atMost: number): KindMesh[] {
  const meshOf = (
    part: PlantPart,
    model: PlantModel,
    grown: number,
    takes: (size: number) => boolean,
  ): KindMesh => {
    const mesh = new InstancedMesh(model.full, part.material, atMost);
    mesh.name = name;
    return { mesh, model, part, takes, grown, planted: 0 };
  };
  return parts.flatMap((part) => {
    const { model, larger } = part;
    if (larger === undefined) return [meshOf(part, model, 1, () => true)];
    return [
      meshOf(part, model, 1, (size) => size < larger.fromSize),
      meshOf(part, larger.model, larger.grown, (size) => size >= larger.fromSize),
    ];
  });
}

const matrix = new Matrix4();
const scaleOfModel = new Vector3();
const tinted = new Color();

/** Adds a plant of that size to those of the kind's meshes that draw it. */
export function addTo(
  meshes: readonly KindMesh[],
  size: number,
  { position, turn, scale }: { position: Vector3; turn: Quaternion; scale: Vector3 },
  /** Its own colour, and its wood's. */
  colour: Color,
  barkColour: Color,
): void {
  for (const each of meshes) {
    if (!each.takes(size)) continue;
    matrix.compose(position, turn, scaleOfModel.copy(scale).divideScalar(each.grown));
    each.mesh.setMatrixAt(each.planted, matrix);
    tinted.copy(each.part.isWood === true ? barkColour : colour);
    const { tint } = each.part;
    if (tint !== undefined) {
      tinted.setRGB(tinted.r * tint[0], tinted.g * tint[1], tinted.b * tint[2]);
    }
    each.mesh.setColorAt(each.planted, tinted);
    each.planted++;
  }
}

export interface MeshesDrawnBy {
  instanceCells: InstanceCells;
  /** Draws a rosette's own leaves for the rosettes nearest the eye. */
  nearInstances: NearInstances;
  seaReach: SeaReach;
}

/** Gives a mesh, when all of the kind are planted, to what draws it. */
export function handOver(
  { mesh, model, part, planted }: KindMesh,
  config: PlantKindConfig,
  { instanceCells, nearInstances, seaReach }: MeshesDrawnBy,
): void {
  if (planted === 0) return;
  mesh.count = planted;
  mesh.castShadow = config.castsShadow;
  mesh.receiveShadow = true;
  if (part.shadowMaterial !== undefined) mesh.customDepthMaterial = part.shadowMaterial;
  if (part.sprigAsLeaves !== undefined && model.sprigs !== undefined) {
    // Each sprig's leaves are the shape its card's picture is of.
    const { shapes, material, atMost, reachShare } = part.sprigAsLeaves;
    const { sprigs } = model;
    shapes.forEach((shape, picture) => {
      nearInstances.addParts(
        {
          kind: 'plants',
          shape,
          material,
          most: Math.ceil(atMost / shapes.length),
          within: plantsConfig.rosettes.within,
          receivesShadow: true,
          reachShare,
        },
        mesh,
        sprigs.filter((sprig) => sprig.picture === picture),
        config.reach,
        1 / SPRIG_CELL_SHOWS,
      );
    });
  }
  const { simplerBeyond, fartherBeyond, closeUpWithin, cellSize } = config;
  instanceCells.split(mesh, {
    kind: 'plants',
    // (whether the sea may reach the foot of what stands at a place: the still sea lies at 0)
    plantByPlant: { maySeaReach: (x, y, z) => y <= seaReach.clearAbove(x, z), blown: 'stirred' },
    reach: config.reach,
    shownWithin: config.shownWithin,
    cellSize,
    simpler:
      model.simpler === null || simplerBeyond === 0
        ? null
        : { shape: model.simpler, beyond: simplerBeyond, cellSize: cellSize ?? CELL_SIZE },
    farther:
      model.farther === undefined || fartherBeyond === undefined
        ? null
        : { shape: model.farther, beyond: fartherBeyond },
    closeUp:
      model.closeUp === undefined || closeUpWithin === undefined
        ? null
        : {
            shape: model.closeUp,
            within: closeUpWithin,
            material: part.closeUpMaterial,
            shadowMaterial: part.closeUpShadowMaterial,
          },
  });
}
