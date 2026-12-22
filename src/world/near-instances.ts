import {
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
  type Scene,
  type PerspectiveCamera,
} from 'three';
import type { InstanceCells, InstanceKind } from './instance-cells';
import { withCornersShared } from './shared-corners';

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
  /**
   * For a shape that grows out as the eye nears: where the pool writes how far it reaches, as a
   * share of `within`. A pool that is full holds the nearest and no more, and the furthest it
   * holds may be well inside `within`: grown by its distance alone, a thing then came into the
   * pool, or left it, at its full size (beside a hedge the 150 nearest rosettes are all within
   * arm's reach, and leaves a hand long were there and gone at every filling). The shader that
   * grows it goes by this share, so that what the pool holds furthest off is nothing yet.
   * Several pools may write to the one: it is then the least of theirs.
   */
  reachShare?: { value: number };
  /**
   * For what gives way where the shape has grown (a tuft's cards, grass-shapes.ts): the same
   * share, brought to where it is by degrees. `reachShare` changes at once at every filling,
   * rightly for the shape, which is nothing yet at the pool's edge; what is sized by it well
   * inside the pool would change size at once with it, at every fifth of a metre walked
   * (tools/look/walk-changes.ts found it in the thick turf, 8 December 2026). After a leap of
   * the eye it is where the share is, at once.
   */
  reachShareEased?: { value: number };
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
  /** The pools are filled by where the eye is; of what they hold, what the camera may see is drawn. */
  update(eyeX: number, eyeZ: number, camera: PerspectiveCamera): void;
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
  /** What it holds, nearest first: so many matrices and colours. The mesh is given those of them in view. */
  held: number;
  heldMatrices: Float32Array;
  heldColours: Float32Array | null;
  /** How far any of the shape lies from its own place, at size 1. */
  shapeReaches: number;
  /** Every instance's matrix and colour, as the kind's own mesh has them. */
  matrices: Float32Array;
  colours: Float32Array | null;
  within: number;
  /** The instances by the square of ground they stand on, squares `within` a side. */
  bySquare: Map<number, number[]>;
  /** The nearest found so far in a filling, nearest first, and how far each is. */
  nearest: Uint32Array;
  distances: Float32Array;
  reachShare: { value: number } | null;
  reachShareEased: { value: number } | null;
  /** Where the eye was when it was last filled, and how far it then reached, as a share of how far it may. */
  filledAtX: number;
  filledAtZ: number;
  reaches: number;
}

const NUMBERS_IN_A_MATRIX = 16;
const X = 12;
const Y = 13;
const Z = 14;
// A pool is filled again when the eye has moved this far from where it was last filled. (A full
// pool's reach is taken at each filling, and what grows by it changes size a little all at once:
// the shorter the way between fillings, the less.) A filling goes through every instance round
// the eye, so only so many pools are filled in a frame, the others in the frames after; but a
// pool the eye has moved this much further from is filled whatever the frame has done already
// (the eye was put somewhere, or runs).
const FILLED_AGAIN_AFTER = 0.2;
/** How much of the way to a pool's reach its eased reach goes in a frame. */
const EASED_EACH_FRAME = 0.15;
const FILLED_AT_ONCE_BEYOND = 0.5;
const POOLS_FILLED_A_FRAME = 3;
// A pool holds the nearest all round the eye, and most of them are not before it: an upright
// phone sees forty degrees across. Only those in view are handed to the graphics card, with so
// much to spare on every side, and they are picked out again when the eye has turned or moved
// by half of that. (All of them were drawn, wherever they stood: a hundred thousand triangles
// and more of a frame, a sixth of it, behind the player's back, 21 December 2026.)
const TO_SPARE = { turning: (8 * Math.PI) / 180, moving: 0.3 } as const;
const PICKED_AGAIN_AFTER = { turning: Math.cos(TO_SPARE.turning / 2), moving: 0.15 } as const;
// Squares are numbered across by so many to a row: far more than an island is squares wide.
const SQUARES_IN_A_ROW = 4096;

/** (Math.hypot guards against numbers no island has, and takes several times as long: a filling asks some thousands of times.) */
const lengthOf = (x: number, z: number) => Math.sqrt(x * x + z * z);

export function createNearInstances(scene: Scene, instanceCells: InstanceCells): NearInstances {
  const pools: Pool[] = [];
  const placesOfEach = new Map<InstancedMesh, Float32Array>();
  /** The pool a frame's fillings begin from: the next one each frame, so that none waits for ever. */
  let firstTried = 0;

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

  /** Fills a pool with the nearest; gives how far it then reaches, as a share of how far it may. */
  function fill(pool: Pool, eyeX: number, eyeZ: number): number {
    const { matrices, colours, within, bySquare, nearest, distances, parts, reach } = pool;
    const { heldMatrices, heldColours } = pool;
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
          const distance = lengthOf(matrices[at + X] - eyeX, matrices[at + Z] - eyeZ);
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
            offer(instance * PARTS_AT_MOST + part, lengthOf(partX - eyeX, partZ - eyeZ));
          }
        }
      }
    }
    for (let i = 0; i < found; i++) {
      const instance = parts === null ? nearest[i] : Math.floor(nearest[i] / PARTS_AT_MOST);
      const from = instance * NUMBERS_IN_A_MATRIX;
      if (parts === null) {
        heldMatrices.set(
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
        placed.toArray(heldMatrices, i * NUMBERS_IN_A_MATRIX);
      }
      if (colours !== null && heldColours !== null) {
        heldColours.set(colours.subarray(instance * 3, instance * 3 + 3), i * 3);
      }
    }
    pool.held = found;
    return found === most ? distances[most - 1] / within : 1;
  }

  // How the eye stood when what is in view was last picked out.
  const pickedFrom = new Vector3(Infinity, Infinity, Infinity);
  const pickedLooking = new Vector3();
  const looking = new Vector3();
  let pickedWithin = 0;

  /** Whether those in view are to be picked out again: the eye has turned, or moved, or sees wider. */
  function hasViewChanged(camera: PerspectiveCamera): boolean {
    camera.getWorldDirection(looking);
    const seesWithin = camera.fov * camera.aspect;
    if (
      looking.dot(pickedLooking) > PICKED_AGAIN_AFTER.turning &&
      camera.position.distanceTo(pickedFrom) < PICKED_AGAIN_AFTER.moving &&
      seesWithin === pickedWithin
    ) {
      return false;
    }
    pickedLooking.copy(looking);
    pickedFrom.copy(camera.position);
    pickedWithin = seesWithin;
    return true;
  }

  /** Gives a pool's mesh those of what it holds that the camera may see. */
  function showThoseInView(pool: Pool, camera: PerspectiveCamera): void {
    const { mesh, heldMatrices, heldColours } = pool;
    const drawnMatrices = mesh.instanceMatrix.array as Float32Array;
    const drawnColours =
      mesh.instanceColor === null ? null : (mesh.instanceColor.array as Float32Array);
    const seen = camera.matrixWorldInverse.elements;
    const halfUp = (camera.fov * Math.PI) / 360;
    const halfAcross = Math.atan(Math.tan(halfUp) * camera.aspect);
    const cosUp = Math.cos(halfUp + TO_SPARE.turning);
    const sinUp = Math.sin(halfUp + TO_SPARE.turning);
    const cosAcross = Math.cos(halfAcross + TO_SPARE.turning);
    const sinAcross = Math.sin(halfAcross + TO_SPARE.turning);
    let drawn = 0;
    for (let i = 0; i < pool.held; i++) {
      const at = i * NUMBERS_IN_A_MATRIX;
      const x = heldMatrices[at + X];
      const y = heldMatrices[at + Y];
      const z = heldMatrices[at + Z];
      let largest = 0;
      for (let axis = 0; axis < 3; axis++) {
        const from = at + axis * 4;
        largest = Math.max(
          largest,
          Math.hypot(heldMatrices[from], heldMatrices[from + 1], heldMatrices[from + 2]),
        );
      }
      const reaches = pool.shapeReaches * largest + TO_SPARE.moving;
      // (from the eye, by its own axes; then how far outside each pair of the view's sides)
      const across = Math.abs(seen[0] * x + seen[4] * y + seen[8] * z + seen[12]);
      const up = Math.abs(seen[1] * x + seen[5] * y + seen[9] * z + seen[13]);
      const ahead = -(seen[2] * x + seen[6] * y + seen[10] * z + seen[14]);
      if (across * cosAcross - ahead * sinAcross > reaches) continue;
      if (up * cosUp - ahead * sinUp > reaches) continue;

      for (let part = 0; part < NUMBERS_IN_A_MATRIX; part++) {
        drawnMatrices[drawn * NUMBERS_IN_A_MATRIX + part] = heldMatrices[at + part];
      }
      if (heldColours !== null && drawnColours !== null) {
        for (let part = 0; part < 3; part++) {
          drawnColours[drawn * 3 + part] = heldColours[i * 3 + part];
        }
      }
      drawn++;
    }
    mesh.count = drawn;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  }

  function addPool(
    { kind, shape, material, most, within, receivesShadow, reachShare, reachShareEased }: NearShape,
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
    const drawn = withCornersShared(shape);
    drawn.computeBoundingSphere();
    if (drawn.boundingSphere === null) throw new Error('a shape for the near with no corners');
    const { center, radius } = drawn.boundingSphere;
    const mesh = new InstancedMesh(drawn, material, most);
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
      held: 0,
      heldMatrices: new Float32Array(most * NUMBERS_IN_A_MATRIX),
      heldColours: colours === null ? null : new Float32Array(most * 3),
      shapeReaches: center.length() + radius,
      matrices,
      colours,
      within,
      bySquare,
      nearest: new Uint32Array(most),
      distances: new Float32Array(most),
      reachShare: reachShare ?? null,
      reachShareEased: reachShareEased ?? null,
      filledAtX: Infinity,
      filledAtZ: Infinity,
      reaches: 1,
    });
  }

  return {
    add(near, instancesOf) {
      addPool(near, instancesOf, null, 0, 1);
    },
    addParts(near, instancesOf, parts, reach, sizeTimes) {
      addPool(near, instancesOf, parts, reach, sizeTimes);
    },

    update(eyeX, eyeZ, camera) {
      const isPickedAgain = hasViewChanged(camera);
      let filled = 0;
      let hasLeapt = false;
      for (let tried = 0; tried < pools.length; tried++) {
        const pool = pools[(firstTried + tried) % pools.length];
        const moved = Math.hypot(eyeX - pool.filledAtX, eyeZ - pool.filledAtZ);
        if (moved < FILLED_AGAIN_AFTER) continue;
        if (moved < FILLED_AT_ONCE_BEYOND && filled >= POOLS_FILLED_A_FRAME) continue;
        if (moved >= FILLED_AT_ONCE_BEYOND) hasLeapt = true;
        pool.reaches = fill(pool, eyeX, eyeZ);
        pool.filledAtX = eyeX;
        pool.filledAtZ = eyeZ;
        filled++;
        if (!isPickedAgain) showThoseInView(pool, camera);
      }
      if (isPickedAgain) for (const pool of pools) showThoseInView(pool, camera);
      if (pools.length > 0) firstTried = (firstTried + 1) % pools.length;
      if (filled > 0) {
        // What grows by a pool's reach goes by the least of the pools that share it.
        for (const pool of pools) if (pool.reachShare !== null) pool.reachShare.value = 1;
        for (const pool of pools) {
          if (pool.reachShare !== null) {
            pool.reachShare.value = Math.min(pool.reachShare.value, pool.reaches);
          }
        }
      }
      for (const pool of pools) {
        if (pool.reachShare === null || pool.reachShareEased === null) continue;
        const toGo = pool.reachShare.value - pool.reachShareEased.value;
        pool.reachShareEased.value += hasLeapt ? toGo : toGo * EASED_EACH_FRAME;
      }
    },

    placesOfEach,
  };
}
