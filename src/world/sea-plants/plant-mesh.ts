import { BufferAttribute, BufferGeometry } from 'three';
import { lengthOfSides, type Triple } from '../../core/maths';
import {
  addCorner,
  addSquare,
  cornersOf,
  createMouldedMesh,
  type MouldedMesh,
} from '../moulded-mesh';

// What the sea's plants are built with, leaf by leaf of a few triangles each. A moulded mesh is lit
// by how its triangles lie; here each corner is told which way it faces, for a leaf is thin.

export interface PlantMesh extends MouldedMesh {
  facings: number[];
}

export const createPlantMesh = (): PlantMesh => ({ ...createMouldedMesh(), facings: [] });

/** A leaf looks mostly up, whichever way it leans: the light under water comes from above, and through a thin leaf. */
const LOOKS_UP = 0.72;

/** Adds a corner, and gives its number. Of the way it faces, only how far it is aside from upright counts. */
export function addLeafCorner(
  mesh: PlantMesh,
  place: Triple,
  facing: Triple,
  paint: Triple,
): number {
  const [x, y, z] = [facing[0] * (1 - LOOKS_UP), LOOKS_UP, facing[2] * (1 - LOOKS_UP)];
  const length = lengthOfSides(x, y, z);
  mesh.facings.push(x / length, y / length, z / length);
  return addCorner(mesh, place, paint);
}

export interface Leaf {
  foot: readonly [x: number, z: number];
  /** The way it leans, how far from upright its foot does (radians), and how much further it has bent by its tip. */
  way: number;
  leans: number;
  bends: number;
  length: number;
  width: number;
  /** Its rings, from its foot to its tip: how far along, how wide there as a share of `width`, and its paint. */
  rings: readonly { along: number; wide: number; paint: Triple }[];
}

/** A strap that rises from its foot and arches over in one smooth curve. A last ring of no width is a point. */
export function addLeaf(mesh: PlantMesh, leaf: Leaf): void {
  const { foot, way, leans, bends, length, width, rings } = leaf;
  const [outX, outZ] = [Math.cos(way), Math.sin(way)];
  let [out, up, along, before] = [0, -0.01, 0, -1];
  for (const ring of rings) {
    const middle = leans + (bends * (along + ring.along)) / 2;
    out += Math.sin(middle) * length * (ring.along - along);
    up += Math.cos(middle) * length * (ring.along - along);
    along = ring.along;
    const half = (width * ring.wide) / 2;
    const [x, z] = [foot[0] + outX * out, foot[1] + outZ * out];
    const facing: Triple = [-outX, 0, -outZ];
    const left = addLeafCorner(mesh, [x - outZ * half, up, z + outX * half], facing, ring.paint);
    if (half > 0) {
      addLeafCorner(mesh, [x + outZ * half, up, z - outX * half], facing, ring.paint);
      if (before >= 0) addSquare(mesh, before, before + 1, left, left + 1);
    } else mesh.triangles.push(before, before + 1, left);
    before = left;
  }
}

export function finishedPlant(mesh: PlantMesh): BufferGeometry {
  const plant = new BufferGeometry();
  plant.setAttribute('position', new BufferAttribute(Float32Array.from(mesh.places), 3));
  plant.setAttribute('normal', new BufferAttribute(Float32Array.from(mesh.facings), 3));
  plant.setAttribute('color', new BufferAttribute(Float32Array.from(mesh.paint), 3));
  // (the coral's shader draws them, by a skin of no pattern: reef-material.ts)
  plant.setAttribute('surface', new BufferAttribute(new Float32Array(cornersOf(mesh) * 3), 3));
  plant.setIndex(new BufferAttribute(Uint16Array.from(mesh.triangles), 1));
  return plant;
}
