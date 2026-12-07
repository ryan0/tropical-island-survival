import {
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
  type Scene,
} from 'three';
import type { InstanceCells, InstanceKind } from './instance-cells';

// A shape too fine to be drawn for every one of a kind (a tussock's every blade) is drawn for
// the few of them nearest the eye, from a pool of that many: as the eye moves, the pool is
// filled again with whichever are nearest now. What the kind is drawn with everywhere
// (instance-cells.ts) goes on being drawn under it, so that nothing is taken away where the
// finer shape appears, and there is nothing to keep in step.

export interface NearShape {
  kind: InstanceKind;
  shape: BufferGeometry;
  material: Material;
  /** At most this many are drawn, the nearest first, and none further off than this. */
  most: number;
  within: number;
  receivesShadow: boolean;
}

/** A part of a model that a shape is drawn at (a sprig of a shrub): where it is in the model, the way it faces, and its size. */
export interface NearPart {
  centre: readonly [number, number, number];
  faces: readonly [number, number, number];
  size: number;
  /** The way the shape's x runs, square to `faces`: left out, any way will do. */
  across?: readonly [number, number, number];
}

export interface NearInstances {
  /** Draws `shape` at those of the mesh's instances that are near the eye. The mesh's instances must be set already. */
  add(near: NearShape, instancesOf: InstancedMesh): void;
  /**
   * Draws `shape` at those parts, of those of the mesh's instances, that are near the eye: its
   * up along the way the part faces (and its x along the part's `across`, if it has one), at
   * `sizeTimes` the part's size. `reach` is how far a part
   * can be from its instance's own place.
   */
  addParts(
    near: NearShape,
    instancesOf: InstancedMesh,
    parts: readonly NearPart[],
    reach: number,
    sizeTimes: number,
  ): void;
  update(eyeX: number, eyeZ: number): void;
  /**
   * Each mesh a pool is drawn with, and every place its instances may come to stand at: the
   * matrices of all of its kind, as an instanced mesh holds its own. (What is sorted once by where
   * it stands, as the picture of what is under the sea is, cannot go by the pool's own instances:
   * they come and go.)
   */
  readonly placesOfEach: ReadonlyMap<InstancedMesh, Float32Array>;
}

interface Pool {
  /** For a pool of parts: what each instance is made of, how far one can be from it, and their sizing. */
  parts: readonly NearPart[] | null;
  reach: number;
  sizeTimes: number;
  mesh: InstancedMesh;
  /** Every instance's matrix and colour, as the kind's own mesh has them. */
  matrices: Float32Array;
  colours: Float32Array | null;
  within: number;
  /** The instances by the square of ground they stand on, squares `within` a side. */
  bySquare: Map<number, number[]>;
  /** The nearest found so far in a filling, nearest first, and how far each is. */
  nearest: Uint32Array;
  distances: Float32Array;
}

const NUMBERS_IN_A_MATRIX = 16;
const X = 12;
const Z = 14;
// The pools are filled again when the eye has moved this far.
const FILLED_AGAIN_AFTER = 0.7;
// Squares are numbered across by so many to a row: far more than an island is squares wide.
const SQUARES_IN_A_ROW = 4096;

export function createNearInstances(scene: Scene, instanceCells: InstanceCells): NearInstances {
  const pools: Pool[] = [];
  const placesOfEach = new Map<InstancedMesh, Float32Array>();
  let filledAtX = Infinity;
  let filledAtZ = Infinity;

  const squareOf = (x: number, z: number, side: number) =>
    Math.floor(z / side) * SQUARES_IN_A_ROW + Math.floor(x / side);

  // What a filling finds is kept as numbers: for a pool of parts, an instance's number times
  // this many, and the part's.
  const PARTS_AT_MOST = 4096;
  const placed = new Matrix4();
  const ofInstance = new Matrix4();
  const partTurn = new Quaternion();
  const partPlace = new Vector3();
  const partFaces = new Vector3();
  const partAcross = new Vector3();
  const partThird = new Vector3();
  const basis = new Matrix4();
  const partSize = new Vector3();
  const UP = new Vector3(0, 1, 0);

  function fill(pool: Pool, eyeX: number, eyeZ: number): void {
    const { mesh, matrices, colours, within, bySquare, nearest, distances, parts, reach } = pool;
    const most = nearest.length;
    const side = within + reach;
    let found = 0;
    const offer = (candidate: number, distance: number): void => {
      if (distance > within || (found === most && distance >= distances[most - 1])) return;
      // Put in its place among those found, nearest first; the furthest falls off the end.
      let place = Math.min(found, most - 1);
      while (place > 0 && distances[place - 1] > distance) {
        distances[place] = distances[place - 1];
        nearest[place] = nearest[place - 1];
        place--;
      }
      distances[place] = distance;
      nearest[place] = candidate;
      if (found < most) found++;
    };
    for (let alongZ = -1; alongZ <= 1; alongZ++) {
      for (let alongX = -1; alongX <= 1; alongX++) {
        const square = bySquare.get(squareOf(eyeX + alongX * side, eyeZ + alongZ * side, side));
        if (square === undefined) continue;
        for (const instance of square) {
          const at = instance * NUMBERS_IN_A_MATRIX;
          const distance = Math.hypot(matrices[at + X] - eyeX, matrices[at + Z] - eyeZ);
          if (parts === null) {
            offer(instance, distance);
            continue;
          }
          if (distance > side) continue;
          // Each of its parts, where the instance's matrix puts it.
          for (let part = 0; part < parts.length; part++) {
            const [x, y, z] = parts[part].centre;
            const partX =
              matrices[at] * x + matrices[at + 4] * y + matrices[at + 8] * z + matrices[at + X];
            const partZ =
              matrices[at + 2] * x +
              matrices[at + 6] * y +
              matrices[at + 10] * z +
              matrices[at + Z];
            offer(instance * PARTS_AT_MOST + part, Math.hypot(partX - eyeX, partZ - eyeZ));
          }
        }
      }
    }
    const poolMatrices = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < found; i++) {
      const instance = parts === null ? nearest[i] : Math.floor(nearest[i] / PARTS_AT_MOST);
      const from = instance * NUMBERS_IN_A_MATRIX;
      if (parts === null) {
        poolMatrices.set(
          matrices.subarray(from, from + NUMBERS_IN_A_MATRIX),
          i * NUMBERS_IN_A_MATRIX,
        );
      } else {
        // The shape's up along the way the part faces, at the part's size: then where the
        // instance puts it.
        const part = parts[nearest[i] % PARTS_AT_MOST];
        partFaces.set(part.faces[0], part.faces[1], part.faces[2]).normalize();
        if (part.across === undefined) partTurn.setFromUnitVectors(UP, partFaces);
        else {
          // (x along `across`, y along `faces`, z square to both)
          partAcross.set(part.across[0], part.across[1], part.across[2]).normalize();
          partThird.crossVectors(partAcross, partFaces);
          partTurn.setFromRotationMatrix(basis.makeBasis(partAcross, partFaces, partThird));
        }
        partPlace.set(part.centre[0], part.centre[1], part.centre[2]);
        partSize.setScalar(part.size * pool.sizeTimes);
        placed.compose(partPlace, partTurn, partSize);
        ofInstance.fromArray(matrices, from);
        placed.premultiply(ofInstance);
        placed.toArray(poolMatrices, i * NUMBERS_IN_A_MATRIX);
      }
      if (colours !== null && mesh.instanceColor !== null) {
        (mesh.instanceColor.array as Float32Array).set(
          colours.subarray(instance * 3, instance * 3 + 3),
          i * 3,
        );
      }
    }
    mesh.count = found;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  }

  function addPool(
    { kind, shape, material, most, within, receivesShadow }: NearShape,
    instancesOf: InstancedMesh,
    parts: readonly NearPart[] | null,
    reach: number,
    sizeTimes: number,
  ): void {
    if (parts !== null && parts.length > PARTS_AT_MOST)
      throw new Error('too many parts to a model');
    const matrices = (instancesOf.instanceMatrix.array as Float32Array).slice(
      0,
      instancesOf.count * NUMBERS_IN_A_MATRIX,
    );
    const colours =
      instancesOf.instanceColor === null
        ? null
        : (instancesOf.instanceColor.array as Float32Array).slice(0, instancesOf.count * 3);
    const side = within + reach;
    const bySquare = new Map<number, number[]>();
    for (let instance = 0; instance < instancesOf.count; instance++) {
      const at = instance * NUMBERS_IN_A_MATRIX;
      const square = squareOf(matrices[at + X], matrices[at + Z], side);
      const others = bySquare.get(square);
      if (others === undefined) bySquare.set(square, [instance]);
      else others.push(instance);
    }
    const mesh = new InstancedMesh(shape, material, most);
    if (colours !== null) {
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    }
    mesh.count = 0;
    mesh.name = `${instancesOf.name}, near`;
    mesh.receiveShadow = receivesShadow;
    // (its instances are wherever the eye is: three.js cannot know its bounds)
    mesh.frustumCulled = false;
    scene.add(mesh);
    placesOfEach.set(mesh, matrices);
    instanceCells.adopt(kind, mesh);
    pools.push({
      parts,
      reach,
      sizeTimes,
      mesh,
      matrices,
      colours,
      within,
      bySquare,
      nearest: new Uint32Array(most),
      distances: new Float32Array(most),
    });
    filledAtX = Infinity;
  }

  return {
    add(near, instancesOf) {
      addPool(near, instancesOf, null, 0, 1);
    },
    addParts(near, instancesOf, parts, reach, sizeTimes) {
      addPool(near, instancesOf, parts, reach, sizeTimes);
    },

    update(eyeX, eyeZ) {
      if (Math.hypot(eyeX - filledAtX, eyeZ - filledAtZ) < FILLED_AGAIN_AFTER) return;
      filledAtX = eyeX;
      filledAtZ = eyeZ;
      for (const pool of pools) fill(pool, eyeX, eyeZ);
    },

    placesOfEach,
  };
}
