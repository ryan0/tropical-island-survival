import {
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type Material,
  type Scene,
} from 'three';
import type { InstanceCells, InstanceKind } from './instance-cells';
import { sendFirst, showFirst } from './instances';
import { withCornersShared } from './shared-corners';
import type { ViewToSpare } from './view-to-spare';
import { letShapeGoOnceSent } from '../core/let-go-once-sent';
import { lengthOfSides } from '../core/maths';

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
   * Several pools may write to the one: it is then the least of theirs. It slides as the eye
   * goes and never leaps (`slideReach`), so what gives way where the shape has grown may go by
   * it too (a tuft's cards, grass-in-the-wind.ts).
   */
  reachShare?: { value: number };
}

/** A part of a model that a shape is drawn at (a sprig of a shrub): where it is in the model, the way it faces, and its size. */
export interface NearPart {
  centre: readonly [number, number, number];
  faces: readonly [number, number, number];
  size: number;
  /** The way the shape's x runs, square to `faces`: left out, any way will do. */
  across?: readonly [number, number, number];
  /**
   * For a part that a bough bears: the way its bough runs, as long as it is quick, and how far the
   * part is moved for each radian it turns by (plants/boughs.ts). All of a model's parts have it,
   * or none. Each instance then carries it (`ITS_SWING`), and where its plant stands (`ITS_FOOT`).
   */
  swings?: { runs: readonly [number, number, number]; lever: number };
}

/** The attributes of a pool of parts that boughs bear: the bough's way and the part's lever, in the world; and the plant's foot. */
export const ITS_SWING = 'itsSwing';
export const ITS_FOOT = 'itsFoot';

export interface NearInstances {
  /** Draws `shape` at those of the mesh's instances that are near the eye. The mesh's instances must be set already. */
  add(near: NearShape, instancesOf: InstancedMesh): void;
  /**
   * Draws `shape` at those parts, of those of the mesh's instances, that are near the eye: its
   * up along the way the part faces (and its x along the part's `across`, if it has one), at
   * `sizeTimes` the part's size. `reach` is how far a part
   * can be from its instance's own place. Parts are the nearest to the eye itself, high and low:
   * by their distance over the ground alone, the eye under a tree had its pool taken up by the
   * crown's top, and an arm's length off the leaves were none of them the near ones. (Whole
   * plants stand on the ground and are measured along it.)
   */
  addParts(
    near: NearShape,
    instancesOf: InstancedMesh,
    parts: readonly NearPart[],
    reach: number,
    sizeTimes: number,
  ): void;
  /** The pools are filled by where the eye is; of what they hold, what the camera may see is drawn. */
  update(eye: Vector3, view: ViewToSpare): void;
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
  /** And for parts that boughs bear, `ITS_SWING` and `ITS_FOOT` of each. */
  swings: HeldNumbers | null;
  feet: HeldNumbers | null;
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
  /** Where the eye was when it was last filled, and how far it then reached: nothing nearer was left out (m). */
  filledAt: Vector3;
  reaches: number;
  /** For a shape that grows as the eye nears: how far off it is nothing yet, as a share of `within`. */
  reachShare: { value: number } | null;
}

/** Some numbers of each instance a pool holds, and the attribute that is given those in view. */
interface HeldNumbers {
  held: Float32Array;
  drawn: InstancedBufferAttribute;
}

/** What grows by how far its pools reach, and those pools (`NearShape.reachShare`). */
interface SharedReach {
  share: { value: number };
  pools: Pool[];
}

const NUMBERS_IN_A_MATRIX = 16;
const X = 12;
const Y = 13;
const Z = 14;
// A pool is filled again when the eye has moved this far from where it was last filled, and what
// grows by its reach falls short of it by as much. A filling goes through every instance round
// the eye, so only so many pools are filled in a frame, the others in the frames after; but a
// pool the eye has moved this much further from is filled whatever the frame has done already
// (the eye was put somewhere, or runs).
const FILLED_AGAIN_AFTER = 0.2;
const FILLED_AT_ONCE_BEYOND = 0.5;
const POOLS_FILLED_A_FRAME = 3;
// (A pool holds the nearest all round the eye, and most of them are not before it: an upright
// phone sees forty degrees across. Only those in view are handed to the graphics card,
// view-to-spare.ts. All of them were drawn, wherever they stood: a hundred thousand triangles
// and more of a frame, a sixth of it, behind the player's back, 21 December 2026.)
// Squares are numbered across by so many to a row: far more than an island is squares wide.
const SQUARES_IN_A_ROW = 4096;

export function createNearInstances(scene: Scene, instanceCells: InstanceCells): NearInstances {
  const pools: Pool[] = [];
  const sharedReaches: SharedReach[] = [];
  const placesOfEach = new Map<InstancedMesh, Float32Array>();
  const eyeWasAt = new Vector3(Infinity, Infinity, Infinity);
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

  /** Fills a pool with the nearest; gives how far it then reaches. */
  function fill(pool: Pool, eye: Vector3): number {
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
        const square = bySquare.get(squareOf(eye.x + alongX * side, eye.z + alongZ * side, side));
        if (square === undefined) continue;
        for (const instance of square) {
          const at = instance * NUMBERS_IN_A_MATRIX;
          const distance = lengthOfSides(matrices[at + X] - eye.x, matrices[at + Z] - eye.z);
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
            const partY =
              matrices[at + 1] * x + matrices[at + 5] * y + matrices[at + 9] * z + matrices[at + Y];
            const partZ =
              matrices[at + 2] * x +
              matrices[at + 6] * y +
              matrices[at + 10] * z +
              matrices[at + Z];
            offer(
              instance * PARTS_AT_MOST + part,
              lengthOfSides(partX - eye.x, partY - eye.y, partZ - eye.z),
            );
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
        if (part.swings !== undefined && pool.swings !== null && pool.feet !== null) {
          // (its way turned as the plant is, and kept as long as it was)
          const [x, y, z] = part.swings.runs;
          const quick = lengthOfSides(x, y, z);
          partFaces
            .set(x, y, z)
            .applyMatrix4(ofInstance)
            .sub(partPlace.setFromMatrixPosition(ofInstance));
          const size = partFaces.length() / quick;
          partFaces.divideScalar(size).toArray(pool.swings.held, i * 4);
          pool.swings.held[i * 4 + 3] = part.swings.lever * size;
          partPlace.toArray(pool.feet.held, i * 3);
        }
      }
      if (colours !== null && heldColours !== null) {
        heldColours.set(colours.subarray(instance * 3, instance * 3 + 3), i * 3);
      }
    }
    pool.held = found;
    return found === most ? distances[most - 1] : within;
  }

  /**
   * Brings what grows by some pools' reach to where they reach now, the eye having gone `walked`
   * since the last frame. The furthest thing a full pool holds is nearer or further at each
   * filling by up to the way between two: where a hedge's 150 nearest rosettes are all within
   * arm's reach that is most of what they grow over, and their leaves sprang open or shut in one
   * frame (24 December 2026). But as the eye goes a metre, nothing comes or goes from it by more
   * than a metre. So this goes no faster than the eye, settles as far short of a filling's reach
   * as the eye goes before the next, and is still when the eye is.
   */
  function slideReach({ share, pools: sharing }: SharedReach, walked: number): void {
    let settlesAt = 1;
    let holdsAllWithin = 1;
    let step = 0;
    for (const { reaches, within, filledAt } of sharing) {
      const sinceFilled = filledAt.distanceTo(eyeWasAt);
      settlesAt = Math.min(settlesAt, Math.max(0, reaches - FILLED_AGAIN_AFTER) / within);
      holdsAllWithin = Math.min(holdsAllWithin, Math.max(0, reaches - sinceFilled) / within);
      step = Math.max(step, walked / within);
    }
    const toGo = settlesAt - share.value;
    // (put somewhere else at once, the eye has nothing to compare what it sees with)
    const goes = walked >= FILLED_AT_ONCE_BEYOND ? toGo : Math.max(-step, Math.min(step, toGo));
    share.value = Math.min(share.value + goes, holdsAllWithin);
  }

  /** One instance's numbers, from where the pool holds them to where the mesh is given them. */
  function giveOne({ held, drawn }: HeldNumbers, from: number, to: number): void {
    const each = drawn.itemSize;
    const into = drawn.array as Float32Array;
    for (let part = 0; part < each; part++) into[to * each + part] = held[from * each + part];
  }

  /** Gives a pool's mesh those of what it holds that the camera may see, and that have grown to be anything. */
  function showThoseInView(pool: Pool, eye: Vector3, view: ViewToSpare): void {
    const { mesh, heldMatrices, heldColours, parts, reachShare, within } = pool;
    const isNothingBeyond = reachShare === null ? Infinity : reachShare.value * within;
    const drawnMatrices = mesh.instanceMatrix.array as Float32Array;
    const drawnColours =
      mesh.instanceColor === null ? null : (mesh.instanceColor.array as Float32Array);
    let drawn = 0;
    for (let i = 0; i < pool.held; i++) {
      const at = i * NUMBERS_IN_A_MATRIX;
      const x = heldMatrices[at + X];
      const y = heldMatrices[at + Y];
      const z = heldMatrices[at + Z];
      const above = parts === null ? 0 : y - eye.y;
      if (lengthOfSides(x - eye.x, above, z - eye.z) > isNothingBeyond) continue;
      let largest = 0;
      for (let axis = 0; axis < 3; axis++) {
        const from = at + axis * 4;
        largest = Math.max(
          largest,
          lengthOfSides(heldMatrices[from], heldMatrices[from + 1], heldMatrices[from + 2]),
        );
      }
      if (!view.maySee(x, y, z, pool.shapeReaches * largest)) continue;

      for (let part = 0; part < NUMBERS_IN_A_MATRIX; part++) {
        drawnMatrices[drawn * NUMBERS_IN_A_MATRIX + part] = heldMatrices[at + part];
      }
      if (heldColours !== null && drawnColours !== null) {
        for (let part = 0; part < 3; part++) {
          drawnColours[drawn * 3 + part] = heldColours[i * 3 + part];
        }
      }
      if (pool.swings !== null) giveOne(pool.swings, i, drawn);
      if (pool.feet !== null) giveOne(pool.feet, i, drawn);
      drawn++;
    }
    showFirst(mesh, drawn);
    if (drawn > 0 && pool.swings !== null) sendFirst(pool.swings.drawn, drawn);
    if (drawn > 0 && pool.feet !== null) sendFirst(pool.feet.drawn, drawn);
  }

  function addPool(
    { kind, shape, material, most, within, receivesShadow, reachShare }: NearShape,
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
    const corners = withCornersShared(shape);
    letShapeGoOnceSent(corners);
    // (its own list of attributes: what each of its instances has is this pool's alone)
    const drawn = new BufferGeometry();
    drawn.attributes = { ...corners.attributes };
    drawn.index = corners.index;
    drawn.computeBoundingSphere();
    if (drawn.boundingSphere === null) throw new Error('a shape for the near with no corners');
    const { center, radius } = drawn.boundingSphere;
    /** So many numbers of each instance, as an attribute of the pool's own shape. */
    const eachHas = (name: string, itemSize: number): HeldNumbers => {
      const numbers = new InstancedBufferAttribute(new Float32Array(most * itemSize), itemSize);
      drawn.setAttribute(name, numbers);
      return { held: new Float32Array(most * itemSize), drawn: numbers };
    };
    const areBorne = parts?.[0]?.swings !== undefined;
    const swings = areBorne ? eachHas(ITS_SWING, 4) : null;
    const feet = areBorne ? eachHas(ITS_FOOT, 3) : null;
    const mesh = new InstancedMesh(drawn, material, most);
    if (colours !== null) {
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    }
    mesh.count = 0;
    mesh.visible = false;
    mesh.name = `${instancesOf.name}, near`;
    mesh.receiveShadow = receivesShadow;
    // (its instances are wherever the eye is: three.js cannot know its bounds)
    mesh.frustumCulled = false;
    scene.add(mesh);
    placesOfEach.set(mesh, matrices);
    instanceCells.adopt(kind, mesh);
    const pool: Pool = {
      parts,
      reach,
      sizeTimes,
      mesh,
      held: 0,
      heldMatrices: new Float32Array(most * NUMBERS_IN_A_MATRIX),
      heldColours: colours === null ? null : new Float32Array(most * 3),
      swings,
      feet,
      shapeReaches: center.length() + radius,
      matrices,
      colours,
      within,
      bySquare,
      nearest: new Uint32Array(most),
      distances: new Float32Array(most),
      filledAt: new Vector3(Infinity, Infinity, Infinity),
      reaches: within,
      reachShare: reachShare ?? null,
    };
    pools.push(pool);
    if (reachShare === undefined) return;
    const shared = sharedReaches.find(({ share }) => share === reachShare);
    if (shared === undefined) sharedReaches.push({ share: reachShare, pools: [pool] });
    else shared.pools.push(pool);
  }

  return {
    add(near, instancesOf) {
      addPool(near, instancesOf, null, 0, 1);
    },
    addParts(near, instancesOf, parts, reach, sizeTimes) {
      addPool(near, instancesOf, parts, reach, sizeTimes);
    },

    update(eye, view) {
      const walked = eye.distanceTo(eyeWasAt);
      eyeWasAt.copy(eye);
      let filled = 0;
      for (let tried = 0; tried < pools.length; tried++) {
        const pool = pools[(firstTried + tried) % pools.length];
        const moved = eye.distanceTo(pool.filledAt);
        if (moved < FILLED_AGAIN_AFTER) continue;
        if (moved < FILLED_AT_ONCE_BEYOND && filled >= POOLS_FILLED_A_FRAME) continue;
        const heldBefore = pool.held;
        pool.reaches = fill(pool, eye);
        pool.filledAt.copy(eye);
        // (most pools have nothing near them, and find that out for next to nothing)
        if (pool.held === 0 && heldBefore === 0) continue;
        filled++;
      }
      if (pools.length > 0) firstTried = (firstTried + 1) % pools.length;
      if (walked > 0) for (const shared of sharedReaches) slideReach(shared, walked);
      if (walked > 0 || view.hasChanged) for (const pool of pools) showThoseInView(pool, eye, view);
    },

    placesOfEach,
  };
}
