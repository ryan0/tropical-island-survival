import {
  Box3,
  InstancedMesh,
  Mesh,
  type BufferAttribute,
  type Material,
  type Object3D,
  type Scene,
} from 'three';
import { twinsOf } from '../world/dissolving';
import { seaConfig } from './sea-config';
import type { SeaReach } from './sea-reach';
import { isNeverInTheSea } from './water-as-fog';

// Everything in the scene sorted by how it stands to the sea, onto three.js's layers: a camera draws
// only what is on a layer it sees, and under-water-picture.ts chooses those for the picture of what is
// under the sea and for the screen. What is on none of these layers (three.js's first, 0) is drawn into
// both.

/** Not drawn into the picture: the sea's surfaces, the sky and all else that takes no fog. */
export const NOT_IN_PICTURE = 1;
/**
 * Drawn into the picture alone, while one is drawn: what stands still and wholly under the lowest the
 * sea's surface goes (and casts no shadow: three.js draws the shadows by what the frame's own drawing
 * sees).
 */
export const ONLY_IN_PICTURE = 2;
/**
 * What stands still and wholly above the sea. It is not drawn into the picture either; and an eye under
 * the water never sees any of it, since the surface over it is a window of sky and a mirror, and
 * nothing shows through (seenFromUnderWater in water-colour/functions/from-under-water.glsl). So for such an eye it is left out of the
 * frame, but for the shadows it casts on the floor. (It was drawn behind the surface: two fifths of a
 * frame's triangles at a coral head, 22 December 2026.)
 */
export const CLEAR_OF_SEA = 3;

// Where in an instance's matrix its place is.
const X_IN_MATRIX = 12;
const HEIGHT_IN_MATRIX = 13;
const Z_IN_MATRIX = 14;
const NUMBERS_IN_A_MATRIX = 16;

type InstancesInASquare = Pick<InstancedMesh, 'geometry' | 'instanceMatrix' | 'count' | 'position'>;

/**
 * Says of a thing that moves that it never leaves the water: while the picture is drawn it is
 * then drawn into that alone, as what stands still under the sea is, and not onto the screen
 * as well under the surface that hides it.
 */
export function staysUnderTheSea(thing: Object3D): void {
  thing.userData.staysUnderTheSea = true;
}

/**
 * Says of a thing that moves that it keeps to the land: it is not drawn into the picture, and not
 * at all for an eye under the water.
 */
export function staysOnLand(thing: Object3D): void {
  thing.userData.staysOnLand = true;
}

/**
 * Has what a material draws coloured at a point inside each of its triangles, and never past their
 * edges. (A dot that a triangle only touches is otherwise coloured as the triangle would be at the
 * dot's middle, were it so large. The picture's dots are larger than many a coral's branch, and what
 * was worked out far off such a branch's end sparkled: with its edges smoothed, the picture flickered
 * as much as without. tools/three-patches-plugin.ts does what is asked for here. Not for the
 * ground or the water, which tell which way they face from one dot to the next.)
 */
function colourInsideEdges(material: Material | Material[]): void {
  for (const each of withTwins(material)) {
    if (each.defines?.COLOURED_INSIDE_EDGES !== undefined) continue;
    each.defines = { ...each.defines, COLOURED_INSIDE_EDGES: '' };
    each.needsUpdate = true;
  }
}

const withTwins = (material: Material | Material[]) => [material, twinsOf(material)].flat(2);

function takesNoFog(material: Material | Material[]): boolean {
  return Array.isArray(material) ? material.every((each) => !each.fog) : !material.fog;
}

const boundsOfShape = new WeakMap<object, Box3>();

/**
 * Whether every one of a square of instances lies wholly under the lowest the sea's surface
 * goes where it stands. (By the box round its shape, turned and sized as the instance is.)
 */
function areAllAlwaysUnderSea(
  thing: InstancesInASquare,
  seaLevel: number,
  { alwaysUnder }: SeaReach,
): boolean {
  const corners = thing.geometry.getAttribute('position') as BufferAttribute;
  let box = boundsOfShape.get(corners);
  if (box === undefined) {
    // (let-go-once-sent.ts)
    if (corners.array.length === 0)
      throw new Error('a shape measured after its corners were let go');
    box = new Box3().setFromBufferAttribute(corners);
    boundsOfShape.set(corners, box);
  }
  const places = thing.instanceMatrix.array;
  for (let i = 0; i < thing.count; i++) {
    const at = i * NUMBERS_IN_A_MATRIX;
    // (the highest corner of the box: each of its three sides adds what it can)
    const top =
      thing.position.y +
      places[at + HEIGHT_IN_MATRIX] +
      Math.max(places[at + 1] * box.min.x, places[at + 1] * box.max.x) +
      Math.max(places[at + 5] * box.min.y, places[at + 5] * box.max.y) +
      Math.max(places[at + 9] * box.min.z, places[at + 9] * box.max.z);
    const x = thing.position.x + places[at + X_IN_MATRIX];
    const z = thing.position.z + places[at + Z_IN_MATRIX];
    if (top > seaLevel - alwaysUnder(x, z)) return false;
  }
  return thing.count > 0;
}

const NOWHERE_ELSE = { x: 0, y: 0, z: 0 };

/**
 * Whether every one of some places, each a matrix, is where the sea never reaches: measured from
 * `from`, where they are a square's own. (By where each stands: none here hangs below its own foot.)
 */
function areAllClearOfSea(
  places: ArrayLike<number>,
  count: number,
  seaLevel: number,
  { clearAbove }: SeaReach,
  from: { x: number; y: number; z: number } = NOWHERE_ELSE,
): boolean {
  for (let i = 0; i < count; i++) {
    const at = i * NUMBERS_IN_A_MATRIX;
    const foot = from.y + places[at + HEIGHT_IN_MATRIX];
    const x = from.x + places[at + X_IN_MATRIX];
    const z = from.z + places[at + Z_IN_MATRIX];
    if (foot <= seaLevel + clearAbove(x, z)) return false;
  }
  return true;
}

const bounds = new Box3();

/**
 * Whether a thing that is no square of instances stands clear of the sea: one that stands still
 * (a mesh that is never moved), wholly above the highest the sea stands anywhere. Of anything
 * that moves, nothing can be said once and for all.
 */
function isClearOfSea(thing: Object3D, seaLevel: number): boolean {
  return (
    thing instanceof Mesh &&
    !thing.matrixAutoUpdate &&
    bounds.setFromObject(thing).min.y >
      seaLevel + seaConfig.underWaterPicture.clearOfTheSea.offshore
  );
}

interface SeaToSortBy {
  seaLevel: number;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
}

/**
 * Puts a thing onto its layer. Says whether it stands clear of the sea.
 * `mayStandAt`: every place it may come to stand at, for one whose instances come and go.
 */
function sortThing(
  thing: Object3D,
  material: Material | Material[],
  { seaLevel, seaReach }: SeaToSortBy,
  mayStandAt?: Float32Array,
): boolean {
  const isSquareOfInstances = thing instanceof InstancedMesh && !thing.matrixAutoUpdate;
  let isClear = thing.userData.staysOnLand === true;
  if (!isClear) {
    if (mayStandAt !== undefined) {
      const count = mayStandAt.length / NUMBERS_IN_A_MATRIX;
      isClear = areAllClearOfSea(mayStandAt, count, seaLevel, seaReach);
    } else if (isSquareOfInstances) {
      const { instanceMatrix, count, position } = thing;
      isClear = areAllClearOfSea(instanceMatrix.array, count, seaLevel, seaReach, position);
    } else isClear = isClearOfSea(thing, seaLevel);
  }

  if (takesNoFog(material)) {
    thing.layers.set(NOT_IN_PICTURE);
  } else if (isClear) {
    thing.layers.set(CLEAR_OF_SEA);
  } else if (
    thing.userData.staysUnderTheSea === true ||
    (isSquareOfInstances && !thing.castShadow && areAllAlwaysUnderSea(thing, seaLevel, seaReach))
  ) {
    thing.layers.set(ONLY_IN_PICTURE);
    colourInsideEdges(material);
  }
  return isClear;
}

/** Puts one square of instances onto its layer that was made after the scene was sorted, of a shape and a material that were there then. */
export function sortSquareBySea(square: InstancedMesh, sea: SeaToSortBy): void {
  sortThing(square, square.material, sea);
}

export interface SortBySeaDependencies extends SeaToSortBy {
  scene: Scene;
  /**
   * Each mesh whose instances come and go (the few of a kind near the eye), with every place one of
   * them may come to stand at, as matrices: it is sorted by those. (Unsorted, the hedge's leaves near
   * the eye were drawn into the picture on every frame, far from any water: a hundred thousand
   * triangles, standing at the hedge.)
   */
  comeAndGo: ReadonlyMap<Object3D, Float32Array>;
}

/** Puts everything in the scene onto its layer. A thing added later is drawn into the picture whatever it is, but for `sortSquareBySea`. */
export function sortBySea({ scene, comeAndGo, ...sea }: SortBySeaDependencies): void {
  scene.updateMatrixWorld();
  const standClearOfSea = new Set<Material>();
  const mayBeInTheSea = new Set<Material>();
  scene.traverse((thing: Object3D & { material?: Material | Material[] }) => {
    if (thing.material === undefined) return;

    const isClear = sortThing(thing, thing.material, sea, comeAndGo.get(thing));
    // (the ground's tiles change their material as they are drawn, and stay as they are)
    const wearers = isClear && thing instanceof InstancedMesh ? standClearOfSea : mayBeInTheSea;
    for (const each of withTwins(thing.material)) wearers.add(each);
  });
  for (const material of mayBeInTheSea) isNeverInTheSea(material, false);
  for (const material of standClearOfSea) {
    if (!mayBeInTheSea.has(material)) isNeverInTheSea(material, true);
  }
}
