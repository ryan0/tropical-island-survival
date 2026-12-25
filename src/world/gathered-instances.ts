import {
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Vector3,
  type IUniform,
  type Material,
} from 'three';
import { lengthOfSides } from '../core/maths';
import { ballsAbout, ballsOfOneSize, NUMBERS_IN_A_BALL, type Blown } from './balls-about';
import { asGoes, DISSOLVES_OVER, GOES_ATTRIBUTE, materialWhilePartGone } from './dissolving';
import { sendFirst, showFirst } from './instances';
import { drawnInTurn } from './nearest-first';
import type { ViewToSpare } from './view-to-spare';

// A kind of thing that stands far apart (trees, shrubs, palms' trunks and crowns, rocks: a few hundred on
// the whole island) is drawn plant by plant. For each shape the kind has there is one mesh, and as the eye
// moves each is filled again with those of the plants in view that stand as far off as that shape
// is for, the nearest first.
//
// (By squares of ground, as the grasses and the corals are drawn (instance-cells.ts), two plants
// made a square, and a square was a draw for every part and shape of the kind: five hundred draws
// looking back at the island from the water. And a whole square took the shape its nearest corner
// asked for: ten shrubs, none nearer than seven metres, in the shape meant for within seven, and
// twelve trees as far as 46 m off in the one meant for within 34. 23 December 2026.)

export interface GatheredShapes {
  full: BufferGeometry;
  simpler: { shape: BufferGeometry; beyond: number };
  farther: { shape: BufferGeometry; beyond: number } | null;
  closeUp: {
    shape: BufferGeometry;
    within: number;
    material?: Material;
    shadowMaterial?: Material;
  } | null;
}

export interface GatheredOptions {
  /** Each plant's own instances of the mesh, by their numbers: one, or as many as a palm has fronds. */
  plants: readonly (readonly number[])[];
  shapes: GatheredShapes;
  /** How far a plant can reach from its first instance's origin. */
  reach: number;
  /** How the wind moves it, for a plant: what is in view is then asked by each one's own size, and not by `reach`. */
  blown: Blown | null;
  /** A plant further off than this is not drawn; 0 for no limit. */
  shownWithin: number;
  /** The shared uniform the stipple goes by (dissolving.ts). */
  dotsOfView: IUniform;
}

/** The box the lamp's shadows are drawn in, as it is about to be drawn. */
export interface ShadowsBox {
  /** Whether a thing that reaches so far from this place can throw a shadow into the box. */
  holds(x: number, y: number, z: number, reach: number): boolean;
  /** How far over the ground a thing's shadow lies from its foot, for each metre it is tall. */
  readonly shadowsFall: { x: number; z: number };
  /** Whether the drawing due is the last one again in a box that has moved on: what changed in it would change at once, and not by degrees. */
  readonly hasOnlyMoved: boolean;
}

export interface GatheredInstances {
  meshes: InstancedMesh[];
  /** Every place one of its instances stands at, as matrices. */
  places: Float32Array;
  /**
   * Picks each plant's shape by how far it stands from `eye`. `shadowsDue`: the box, if this frame
   * draws the shadows. `seconds`: since the frame before.
   */
  update(eye: Vector3, view: ViewToSpare, shadowsDue: ShadowsBox | null, seconds: number): void;
}

/** One shape's mesh, how far gone each of the instances it now holds is (dissolving.ts), and how many those are. */
interface Shown {
  mesh: InstancedMesh;
  goes: InstancedBufferAttribute | null;
  held: number;
}

/** One of a kind's shapes: the mesh of the plants that stand in it whole, and that of those part gone, which for cut-out leaves is the same. */
interface Shape {
  whole: Shown;
  partGone: Shown;
}

const NUMBERS_IN_A_MATRIX = 16;
const X = 12;
const Y = 13;
const Z = 14;
// The plants are gathered again after so much of the eye's way (m), and at every frame while one
// of them is changing shape.
const GATHERED_AGAIN_AFTER = 0.15;

// A plant gives one shape up for the next in so many seconds, through a stipple, once the eye has
// passed the distance for it. (By the eye's way, as a square of plants does (dissolving.ts), it
// stood half changed for as long as the eye stood still, and somewhere in view one always did:
// all that a judge of twelve shuffled pairs had to choose by, 23 December 2026.)
const CHANGES_IN = 0.6;
// It takes its nearer shape again only this much nearer (m), or an eye that sways would have it
// change to and fro.
const HOLDS_ON_FOR = 0.5;
// An eye that has gone further than this between two gatherings (m) has leapt: all is as it should
// be there at once.
const A_LEAP = 1;

// A plant whose shadow comes no nearer to the eye than this (m) casts it with its furthest shape: from
// here on a dot of the screen is more than half as large as a dot of the shadows' picture. It goes by
// where the shadow lies: in a low sun a tree sixty metres off throws its crown's at the player's feet.
const SHADOW_IS_FAR_BEYOND = 25;

// A plant's shapes by the eye's distance, the nearest first.
const FULL = 0;
const SIMPLER = 1;
const FARTHER = 2;

const goneAt = (from: number, distance: number) =>
  Math.min(1, Math.max(0, 1 + (distance - from) / DISSOLVES_OVER));

/** Copies so many instances' numbers, `each` of them for one, from one list's place into another's. */
function copy(
  from: Float32Array,
  first: number,
  count: number,
  into: Float32Array,
  at: number,
  each: number,
): void {
  const shift = (first - at) * each;
  for (let i = at * each; i < (at + count) * each; i++) into[i] = from[i + shift];
}

/** Draws some of a finished mesh's instances plant by plant. Its meshes are added to `parent`. */
export function gatherInstances(
  whole: InstancedMesh,
  { plants, shapes, reach, blown, shownWithin, dotsOfView }: GatheredOptions,
  parent: Group,
): GatheredInstances {
  const count = plants.length;
  const instances = plants.flat();
  // (a plant's instances follow one another: from its own first to the next one's)
  const firstOf = new Uint32Array(count + 1);
  plants.forEach((own, plant) => (firstOf[plant + 1] = firstOf[plant] + own.length));
  const ofThePlants = (all: ArrayLike<number>, each: number) =>
    Float32Array.from(
      { length: instances.length * each },
      (_, i) => all[instances[Math.floor(i / each)] * each + (i % each)],
    );
  const matrices = ofThePlants(whole.instanceMatrix.array, NUMBERS_IN_A_MATRIX);
  const colours = whole.instanceColor === null ? null : ofThePlants(whole.instanceColor.array, 3);

  function show(shape: BufferGeometry, itsMaterial: Material, comesAndGoes: boolean): Shown {
    const own = new BufferGeometry();
    own.attributes = { ...shape.attributes };
    own.index = shape.index;
    own.groups = shape.groups;
    let goes: InstancedBufferAttribute | null = null;
    if (comesAndGoes) {
      goes = new InstancedBufferAttribute(new Float32Array(instances.length), 1);
      goes.setUsage(DynamicDrawUsage);
      own.setAttribute(GOES_ATTRIBUTE, goes);
    }
    const mesh = new InstancedMesh(own, itsMaterial, instances.length);
    mesh.name = whole.name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    if (colours !== null) {
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(instances.length * 3), 3);
      mesh.instanceColor.setUsage(DynamicDrawUsage);
    }
    mesh.count = 0;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    // (its instances are wherever the eye looks: three.js cannot know its bounds)
    mesh.frustumCulled = false;
    mesh.receiveShadow = whole.receiveShadow;
    // (for whoever asks where the kind stands: what the mesh holds is what is in view)
    mesh.userData.standsAt = matrices;
    parent.add(mesh);
    return { mesh, goes, held: 0 };
  }

  if (Array.isArray(whole.material)) throw new Error(`${whole.name} is of several materials`);
  const material: Material = whole.material;
  const materialPartGone = materialWhilePartGone(material, dotsOfView);
  function showWholeOrPartGone(shape: BufferGeometry): Shape {
    const partGone = show(shape, materialPartGone, true);
    return {
      whole: materialPartGone === material ? partGone : show(shape, material, false),
      partGone,
    };
  }

  const full = showWholeOrPartGone(shapes.full);
  const simpler = showWholeOrPartGone(shapes.simpler.shape);
  const farther = shapes.farther === null ? null : showWholeOrPartGone(shapes.farther.shape);
  const closeUp =
    shapes.closeUp === null
      ? null
      : show(shapes.closeUp.shape, shapes.closeUp.material ?? material, false);
  const onScreen = [
    ...new Set([full, simpler, farther].flatMap((shape) => shape && [shape.whole, shape.partGone])),
    closeUp,
  ].filter((shown): shown is Shown => !!shown);

  const otherShapes = [shapes.simpler, shapes.farther, shapes.closeUp];
  const allShapes = [shapes.full, ...otherShapes.flatMap((its) => its?.shape ?? [])];
  const balls =
    blown === null
      ? ballsOfOneSize(reach, matrices, firstOf)
      : ballsAbout(allShapes, blown, matrices, firstOf);

  // The plants, nearest first, and how far off each is. The order is kept from one gathering to the
  // next, when it is nearly right already.
  const order = Uint16Array.from({ length: count }, (_, plant) => plant);
  const distances = new Float32Array(count);

  // The simpler shape casts a plant's shadow near the eye, for a shadow's dot on the ground is a hand
  // across, and the furthest shape does further off. Each is a mesh of its own, for a plant behind the
  // eye casts a shadow too, and is there only for the frames that draw the shadows; on the screen it is
  // told it has no instances. (three.js 0.128 asks a mesh before and after it is drawn on the screen,
  // and not for a shadow.)
  function castWith(shape: BufferGeometry): Shown {
    const casting = show(shape, material, false);
    const { mesh } = casting;
    // (three.js's types say every mesh has one; most have none)
    const { customDepthMaterial } = whole as { customDepthMaterial?: Material };
    if (customDepthMaterial !== undefined) mesh.customDepthMaterial = customDepthMaterial;
    mesh.castShadow = true;
    mesh.onBeforeRender = () => {
      mesh.count = 0;
    };
    mesh.onAfterRender = () => {
      mesh.count = casting.held;
    };
    return casting;
  }
  const castsNear = whole.castShadow ? castWith(shapes.simpler.shape) : null;
  const castsFar =
    whole.castShadow && shapes.farther !== null ? castWith(shapes.farther.shape) : castsNear;
  const casters = [...new Set([castsNear, castsFar])].filter((shown) => shown !== null);

  function put(shown: Shown, plant: number, gone: number, takesWhatIsLeft: boolean): void {
    const { mesh, goes, held } = shown;
    // (the first put in a mesh is the nearest of those it holds)
    if (held === 0) mesh.renderOrder = drawnInTurn(distances[plant]);
    const first = firstOf[plant];
    const own = firstOf[plant + 1] - first;
    copy(
      matrices,
      first,
      own,
      mesh.instanceMatrix.array as Float32Array,
      held,
      NUMBERS_IN_A_MATRIX,
    );
    if (colours !== null && mesh.instanceColor !== null) {
      copy(colours, first, own, mesh.instanceColor.array as Float32Array, held, 3);
    }
    if (goes !== null) {
      (goes.array as Float32Array).fill(asGoes(gone, takesWhatIsLeft), held, held + own);
    }
    shown.held += own;
  }

  function handOver({ mesh, goes, held }: Shown): void {
    showFirst(mesh, held);
    if (held > 0 && goes !== null) sendFirst(goes, held);
  }

  // (Three numbers and never an array of three taken apart: one was made anew for every plant in every frame, a good part
  // of all that the program left for the browser to clear away.)
  function sortByDistance(eye: Vector3): void {
    for (let plant = 0; plant < count; plant++) {
      const at = firstOf[plant] * NUMBERS_IN_A_MATRIX;
      distances[plant] = lengthOfSides(
        matrices[at + X] - eye.x,
        matrices[at + Y] - eye.y,
        matrices[at + Z] - eye.z,
      );
    }
    for (let i = 1; i < count; i++) {
      const plant = order[i];
      const distance = distances[plant];
      let place = i;
      while (place > 0 && distances[order[place - 1]] > distance) {
        order[place] = order[place - 1];
        place--;
      }
      order[place] = plant;
    }
  }

  // What each plant stands as, what it is turning into (the same, for most), and how far it has
  // turned, from 0 to 1.
  const standsAs = new Uint8Array(count);
  const turnsInto = new Uint8Array(count);
  const turned = new Float32Array(count);
  // The gathering each was last in view at.
  const lastInView = new Uint32Array(count);
  let gathering = 1;

  function shapeAt(distance: number, now: number): number {
    const holdsOnTo = (shape: number) => (now >= shape ? HOLDS_ON_FOR : 0);
    if (shapes.farther !== null && distance > shapes.farther.beyond - holdsOnTo(FARTHER)) {
      return FARTHER;
    }
    return distance > shapes.simpler.beyond - holdsOnTo(SIMPLER) ? SIMPLER : FULL;
  }

  /** Turns a plant towards the shape for its distance: at once if nobody saw it as it was. */
  function turn(plant: number, distance: number, seconds: number, isAtOnce: boolean): void {
    const wanted = shapeAt(distance, standsAs[plant]);
    if (isAtOnce) {
      standsAs[plant] = wanted;
      turnsInto[plant] = wanted;
      return;
    }
    if (turnsInto[plant] === standsAs[plant]) {
      if (wanted === standsAs[plant]) return;
      turnsInto[plant] = wanted;
      turned[plant] = 0;
    }
    // (back again, if the eye has turned back)
    turned[plant] += ((wanted === standsAs[plant] ? -1 : 1) * seconds) / CHANGES_IN;
    if (turned[plant] >= 1) standsAs[plant] = turnsInto[plant];
    else if (turned[plant] <= 0) turnsInto[plant] = standsAs[plant];
  }

  function meshFor(shape: number, gone: number): Shown {
    const its = shape === FULL ? full : shape === FARTHER && farther !== null ? farther : simpler;
    return gone > 0 ? its.partGone : its.whole;
  }

  /** Puts one plant in the mesh of its shape, or in two while it turns from one into the other. Gives whether it is turning. */
  function putAsItStands(plant: number, distance: number, distanceOnMap: number): boolean {
    const shape = standsAs[plant];
    // (by its distance on the map, as the mound that stands for it from there on goes: far-shapes.ts)
    const goneFromSight = shownWithin === 0 ? 0 : goneAt(shownWithin, distanceOnMap);
    if (goneFromSight > 0) {
      if (goneFromSight < 1) put(meshFor(shape, goneFromSight), plant, goneFromSight, false);
      return false;
    }
    if (turnsInto[plant] !== shape) {
      const done = turned[plant];
      put(meshFor(shape, done), plant, done, false);
      put(meshFor(turnsInto[plant], 1 - done), plant, 1 - done, true);
      return true;
    }
    const isCloseUp = shape === FULL && shapes.closeUp !== null && distance < shapes.closeUp.within;
    put(isCloseUp && closeUp !== null ? closeUp : meshFor(shape, 0), plant, 0, false);
    return false;
  }

  function gather(eye: Vector3, view: ViewToSpare, seconds: number, hasLeapt: boolean): boolean {
    sortByDistance(eye);
    gathering++;
    for (const shown of onScreen) shown.held = 0;
    let isAnyTurning = false;
    for (let i = 0; i < count; i++) {
      const plant = order[i];
      const ball = plant * NUMBERS_IN_A_BALL;
      if (!view.maySee(balls[ball], balls[ball + 1], balls[ball + 2], balls[ball + 3])) continue;
      const wasInView = lastInView[plant] === gathering - 1;
      lastInView[plant] = gathering;
      turn(plant, distances[plant], seconds, hasLeapt || !wasInView);
      const at = firstOf[plant] * NUMBERS_IN_A_MATRIX;
      const onMap = lengthOfSides(matrices[at + X] - eye.x, matrices[at + Z] - eye.z);
      if (putAsItStands(plant, distances[plant], onMap)) isAnyTurning = true;
    }
    for (const shown of onScreen) handOver(shown);
    return isAnyTurning;
  }

  /** Whether the eye is far from all of the shadow of a plant: it lies from beneath the plant to where its top's falls. */
  function isShadowFar(ball: number, eye: Vector3, box: ShadowsBox): boolean {
    // (its height over the sea: the land is low, and a shadow taken for longer than it is only comes nearer)
    const top = balls[ball + 1] + balls[ball + 3];
    const alongX = box.shadowsFall.x * top;
    const alongZ = box.shadowsFall.z * top;
    const [toEyeX, toEyeZ] = [eye.x - balls[ball], eye.z - balls[ball + 2]];
    // (with the sun overhead a shadow has no length, and nought may not be divided by)
    const nearest =
      (toEyeX * alongX + toEyeZ * alongZ) / (alongX * alongX + alongZ * alongZ + 1e-6);
    const share = Math.min(1, Math.max(0, nearest));
    return (
      lengthOfSides(toEyeX - share * alongX, Math.max(0, eye.y - top), toEyeZ - share * alongZ) >
      SHADOW_IS_FAR_BEYOND
    );
  }

  // Which plants cast with the furthest shape, and in which of the drawings each was last.
  const castsFromAfar = new Uint8Array(count);
  const lastCast = new Uint32Array(count);
  let castings = 1;

  /** Those whose shadows fall in the box. A plant goes from casting with one shape to the other only where that shows by degrees. */
  function gatherCasters(
    near: Shown,
    far: Shown,
    eye: Vector3,
    box: ShadowsBox,
    hasLeapt: boolean,
  ): void {
    castings++;
    const isEachAsItWas = box.hasOnlyMoved && !hasLeapt;
    for (const casting of casters) casting.held = 0;
    for (let plant = 0; plant < count; plant++) {
      const ball = plant * NUMBERS_IN_A_BALL;
      if (box.holds(balls[ball], balls[ball + 1], balls[ball + 2], balls[ball + 3])) {
        if (!isEachAsItWas || lastCast[plant] !== castings - 1) {
          castsFromAfar[plant] = isShadowFar(ball, eye, box) ? 1 : 0;
        }
        lastCast[plant] = castings;
        put(castsFromAfar[plant] === 1 ? far : near, plant, 0, false);
      }
    }
    for (const casting of casters) handOver(casting);
  }

  const gatheredFrom = new Vector3(Infinity, Infinity, Infinity);
  let isAnyTurning = false;
  return {
    meshes: [...onScreen, ...casters].map(({ mesh }) => mesh),
    places: matrices,

    update(eye, view, shadowsDue, seconds) {
      const gone = eye.distanceTo(gatheredFrom);
      const hasLeapt = !(gone < A_LEAP);
      if (view.hasChanged || isAnyTurning || !(gone < GATHERED_AGAIN_AFTER)) {
        isAnyTurning = gather(eye, view, seconds, hasLeapt);
        gatheredFrom.copy(eye);
      }
      if (castsNear === null || castsFar === null) return;
      if (shadowsDue !== null) gatherCasters(castsNear, castsFar, eye, shadowsDue, hasLeapt);
      else for (const { mesh } of casters) mesh.visible = false;
    },
  };
}
