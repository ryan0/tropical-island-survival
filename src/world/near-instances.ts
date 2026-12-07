import {
  InstancedBufferAttribute,
  InstancedMesh,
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

export interface NearInstances {
  /** Draws `shape` at those of the mesh's instances that are near the eye. The mesh's instances must be set already. */
  add(near: NearShape, instancesOf: InstancedMesh): void;
  update(eyeX: number, eyeZ: number): void;
}

interface Pool {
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
  let filledAtX = Infinity;
  let filledAtZ = Infinity;

  const squareOf = (x: number, z: number, side: number) =>
    Math.floor(z / side) * SQUARES_IN_A_ROW + Math.floor(x / side);

  function fill(pool: Pool, eyeX: number, eyeZ: number): void {
    const { mesh, matrices, colours, within, bySquare, nearest, distances } = pool;
    const most = nearest.length;
    let found = 0;
    for (let alongZ = -1; alongZ <= 1; alongZ++) {
      for (let alongX = -1; alongX <= 1; alongX++) {
        const square = bySquare.get(
          squareOf(eyeX + alongX * within, eyeZ + alongZ * within, within),
        );
        if (square === undefined) continue;
        for (const instance of square) {
          const at = instance * NUMBERS_IN_A_MATRIX;
          const distance = Math.hypot(matrices[at + X] - eyeX, matrices[at + Z] - eyeZ);
          if (distance > within || (found === most && distance >= distances[most - 1])) continue;
          // Put in its place among those found, nearest first; the furthest falls off the end.
          let place = Math.min(found, most - 1);
          while (place > 0 && distances[place - 1] > distance) {
            distances[place] = distances[place - 1];
            nearest[place] = nearest[place - 1];
            place--;
          }
          distances[place] = distance;
          nearest[place] = instance;
          if (found < most) found++;
        }
      }
    }
    const poolMatrices = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < found; i++) {
      const from = nearest[i] * NUMBERS_IN_A_MATRIX;
      poolMatrices.set(
        matrices.subarray(from, from + NUMBERS_IN_A_MATRIX),
        i * NUMBERS_IN_A_MATRIX,
      );
      if (colours !== null && mesh.instanceColor !== null) {
        (mesh.instanceColor.array as Float32Array).set(
          colours.subarray(nearest[i] * 3, nearest[i] * 3 + 3),
          i * 3,
        );
      }
    }
    mesh.count = found;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  }

  return {
    add({ kind, shape, material, most, within, receivesShadow }, instancesOf) {
      const matrices = (instancesOf.instanceMatrix.array as Float32Array).slice(
        0,
        instancesOf.count * NUMBERS_IN_A_MATRIX,
      );
      const colours =
        instancesOf.instanceColor === null
          ? null
          : (instancesOf.instanceColor.array as Float32Array).slice(0, instancesOf.count * 3);
      const bySquare = new Map<number, number[]>();
      for (let instance = 0; instance < instancesOf.count; instance++) {
        const at = instance * NUMBERS_IN_A_MATRIX;
        const square = squareOf(matrices[at + X], matrices[at + Z], within);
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
      instanceCells.adopt(kind, mesh);
      pools.push({
        mesh,
        matrices,
        colours,
        within,
        bySquare,
        nearest: new Uint32Array(most),
        distances: new Float32Array(most),
      });
      filledAtX = Infinity;
    },

    update(eyeX, eyeZ) {
      if (Math.hypot(eyeX - filledAtX, eyeZ - filledAtZ) < FILLED_AGAIN_AFTER) return;
      filledAtX = eyeX;
      filledAtZ = eyeZ;
      for (const pool of pools) fill(pool, eyeX, eyeZ);
    },
  };
}
