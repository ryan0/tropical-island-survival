import {
  BufferGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Sphere,
  Vector3,
  type IUniform,
  type Material,
  type Scene,
} from 'three';
import type { Blown } from './balls-about';
import { createGoes, dissolves, drawnWholeForNow, twinsOf } from './dissolving';
import { letShapeGoOnceSent } from '../core/let-go-once-sent';
import { lengthOfSides } from '../core/maths';
import { createStillGroup } from '../core/still-group';
import { holdsEverything } from '../core/test-hooks';
import { gatherInstances, type GatheredInstances, type ShadowsBox } from './gathered-instances';
import { withCornersShared } from './shared-corners';
import {
  createSquaresShown,
  createTurning,
  type Square,
  type SquarePlaced,
  type Turning,
} from './squares-shown';
import type { ViewToSpare } from './view-to-spare';
import { cutHardForNow } from './plants/smooth-edges';

// three.js draws an instanced mesh in full, on screen or not, in the picture and again in the
// shadow pass. So a finished, static instanced mesh (plants, rocks) is regrouped into one mesh
// for each square of the map, and those are added to the scene instead:
//   - a square out of view, or outside the shadow box round the player, is skipped;
//   - each square sits at its own middle, so three.js can draw the near ones first and skip
//     the pixels hidden behind them;
//   - small things that cannot be made out from far away need not be drawn there at all;
//   - a square far enough off can be drawn with a simpler shape: fewer, larger leaves are
//     the same plant to the eye at that range;
//   - and a kind that has a simpler shape casts its shadow with it at every distance: a
//     shadow's dot on the ground is a hand across, and tells a cup of leaves from a card of
//     them no better than the far eye does. (With every near square's full shape in it, a
//     redrawing of the shadows, twice a second as the sun turns, was 850 thousand triangles.)

export interface SimplerShape {
  shape: BufferGeometry;
  /** The simpler shape is drawn from this distance on. */
  beyond: number;
  /** The side of a square. Smaller squares mean only what is really close gets the full shape. */
  cellSize?: number;
}

/**
 * Squares that several kinds have in common, so that one shape drawn far off for all of them
 * (`shownBeyond`) comes in through the stipple exactly as each kind's own near shape goes out.
 */
export interface SharedSquares {
  side: number;
  /** The middle of all that stands in the square a place lies in, and how far from it any of that stands. */
  at: (x: number, z: number) => { middle: Vector3; radius: number };
}

/** What a square's things are: the debug panel can leave a whole kind out, to read what it costs. */
export type InstanceKind = 'plants' | 'rocks' | 'coral';

export interface PlantByPlant {
  maySeaReach: (x: number, y: number, z: number) => boolean;
  instancesOfEach?: readonly number[];
  /** How the wind moves it, for a plant. */
  blown?: Blown;
}

export interface SplitOptions {
  kind: InstanceKind;
  /** How far one instance can reach from its own origin. */
  reach: number;
  /** A square further than this from the camera is not drawn; 0 or nothing for no limit. */
  shownWithin?: number;
  /**
   * The side of a square, for a kind with no simpler shape whose squares are shown only near
   * the eye: all of a square is drawn while any of it is near enough, so its side is how much
   * more than `shownWithin` is drawn. (A simpler shape names its own.)
   */
  cellSize?: number;
  simpler?: SimplerShape | null;
  /** A third shape, for the furthest: it takes over from the simpler one from its distance on. */
  farther?: { shape: BufferGeometry; beyond: number } | null;
  /**
   * The squares by which it comes and goes, where other kinds go by the same ones. It is sorted
   * into them, or, with a `cellSize` that goes into their side a whole number of times, into
   * parts of them that come and go together: then only what is really close gets the finest shape.
   */
  sharedSquares?: SharedSquares | null;
  /**
   * For a kind that stands far apart and has a simpler shape: it is not cut into squares, but
   * drawn plant by plant (gathered-instances.ts), those the sea may reach apart from the rest,
   * so that these are not drawn into the picture of what is under it. `instancesOfEach`: how many
   * of the mesh's instances, in turn, make up each plant, where that is more than one (a palm's fronds).
   */
  plantByPlant?: PlantByPlant | null;
  /** A square nearer than this is not drawn: another shape stands for it there, and goes out as this one comes in. */
  shownBeyond?: number;
  /**
   * For what lies under the sea: seen from well above the water, `shownWithin` or `shownBeyond`
   * (whichever is where the near shape and the far one change places) is this share of itself.
   */
  shareFromAboveSea?: number;
  /** For a kind seen at arm's length: the shape its squares within so many metres are drawn with. */
  closeUp?: {
    shape: BufferGeometry;
    within: number;
    /** What it and its shadow are drawn with, where that is not what the full shape is (one whose parts open by degrees). */
    material?: Material;
    shadowMaterial?: Material;
  } | null;
  /**
   * Its finest shape, its full one and its simpler one change places in so many seconds, once the eye
   * has passed the distance for it, and not over a stretch of the eye's way: for a kind of the
   * sea's floor that is looked at from arm's length, where an eye that stops would have it half
   * changed before it. An eye over the sea, which sees it through the moving surface and in a
   * picture of half the screen's dots, has its finer shapes only of what is within a few metres.
   */
  changesShapeIn?: number;
  /**
   * Its squares' meshes are made as the eye first comes near enough to see them (`shownWithin`): for
   * the corals, whose squares are eighteen thousand, and their meshes were 85 MB of the program's memory.
   */
  isMadeWhenNear?: boolean;
}

export interface InstanceCells {
  /** Adds the mesh's instances to the scene, square by square. */
  split(mesh: InstancedMesh, options: SplitOptions): void;
  /**
   * Whoever has sorted all there is in the scene onto layers of its own is told from now on of each
   * mesh that is made later (`isMadeWhenNear`), before it is first drawn.
   */
  sortThoseMadeLater(sort: (mesh: InstancedMesh) => void): void;
  /**
   * Picks the full shape, the simpler shape or nothing for every square, by its distance.
   * `shadowsDue`: the box of the lamp's shadows if the frame about to be drawn draws them afresh,
   * for which what casts them with its simpler shape has that brought out. `seconds`: since the
   * frame before.
   */
  update(
    cameraPosition: Vector3,
    view: ViewToSpare,
    shadowsDue: ShadowsBox | null,
    seconds: number,
  ): void;
  /**
   * Each mesh that is drawn plant by plant, and every place its plants stand at, as matrices: what
   * it holds itself is what is in view.
   */
  readonly placesOfEach: ReadonlyMap<InstancedMesh, Float32Array>;
  /** A debug switch: draws a whole kind of thing, or leaves it out of the picture and the shadows. */
  show(kind: InstanceKind, isShown: boolean): void;
  isShown(kind: InstanceKind): boolean;
  /** The same for the meshes of one name (one kind of plant, with what is drawn for the nearest of it). */
  showNamed(name: string, isShown: boolean): void;
  isNamedShown(name: string): boolean;
  /** A debug switch: every square drawn with no stipple in its shader, coming and going at once, or through the stipple as usual. */
  drawWhole(isWhole: boolean): void;
  readonly isDrawnWhole: boolean;
  /**
   * A debug switch: no shader of a square's leaves a dot out. Every leaf's card is drawn whole,
   * its picture cutting nothing out of it (so every plant is a heap of cards), and there is no
   * stipple; or all is as usual again.
   */
  cutNothingOut(isNothingCutOut: boolean): void;
  /** A debug switch: every leaf cut out all or nothing, dot by dot, or with smooth edges as usual. */
  cutLeavesHard(isHard: boolean): void;
  readonly areLeavesCutHard: boolean;
  readonly isNothingCutOut: boolean;
  /** Every square's meshes of a kind, for the debug panel's measuring. */
  meshesOf(kind: InstanceKind): readonly InstancedMesh[];
  /** Counts a mesh made elsewhere (near-instances.ts) as one of a kind's, so that the debug switch leaves it out with them. */
  adopt(kind: InstanceKind, mesh: InstancedMesh): void;
}

const USUAL_CELL_SIZE = 64;
// A layer the camera does not draw: a kind that is left out is put on it. (Not `visible`, which says
// which of a square's two shapes is drawn.)
const NOT_DRAWN_LAYER = 31;
const NUMBERS_IN_A_MATRIX = 16;
// Where in an instance's matrix its position is.
const X = 12;
const Y = 13;
const Z = 14;

/** The instances by the square of the map each stands in. */
function byCell(matrices: Float32Array, count: number, cellSize: number): Iterable<number[]> {
  const instancesByCell = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const at = i * NUMBERS_IN_A_MATRIX;
    const key = `${Math.floor(matrices[at + X] / cellSize)},${Math.floor(matrices[at + Z] / cellSize)}`;
    const instances = instancesByCell.get(key);
    if (instances === undefined) instancesByCell.set(key, [i]);
    else instances.push(i);
  }
  return instancesByCell.values();
}

/** A shape as it is sent to the graphics card: each corner once, and the program's copy let go. */
function shapeToDraw(shape: BufferGeometry): BufferGeometry {
  const shared = withCornersShared(shape);
  letShapeGoOnceSent(shared);
  return shared;
}

/** The middle of where some instances stand, and how far from it the furthest does. */
function roundThem(matrices: Float32Array, instances: readonly number[]) {
  const middle = new Vector3();
  for (const instance of instances) {
    const at = instance * NUMBERS_IN_A_MATRIX;
    middle.x += matrices[at + X];
    middle.y += matrices[at + Y];
    middle.z += matrices[at + Z];
  }
  middle.multiplyScalar(1 / instances.length);
  let radius = 0;
  for (const instance of instances) {
    const at = instance * NUMBERS_IN_A_MATRIX;
    radius = Math.max(
      radius,
      lengthOfSides(
        matrices[at + X] - middle.x,
        matrices[at + Y] - middle.y,
        matrices[at + Z] - middle.z,
      ),
    );
  }
  return { middle, radius };
}

/** `dotsOfView`: the shared uniform the stipple goes by (dissolving.ts). */
export function createInstanceCells(scene: Scene, dotsOfView: IUniform): InstanceCells {
  const meshesOfKind: Record<InstanceKind, InstancedMesh[]> = { plants: [], rocks: [], coral: [] };
  const gathered: GatheredInstances[] = [];
  const placesOfEach = new Map<InstancedMesh, Float32Array>();
  const kindsLeftOut = new Set<InstanceKind>();
  const namesLeftOut = new Set<string>();
  const stippled = new Set<Material>();
  let isDrawnWhole = false;
  let isNothingCutOut = false;
  let areLeavesCutHard = false;
  /** What each material's picture cuts out below, while the debug switch has it cut nothing out. */
  const cutOutBelow = new Map<Material, number>();
  const layersWhenShown = new Map<InstancedMesh, number>();
  let sortMadeLater: ((mesh: InstancedMesh) => void) | null = null;
  // (Where each square is in the world is worked out once, as it is made.)
  const squares = createStillGroup();
  squares.name = 'squares';
  scene.add(squares);
  // (only the squares that change with distance: the rest are left to three.js)
  const squaresShown = createSquaresShown(squares);

  /** Takes a mesh out of every drawing while its kind or its name is left out, and puts it back on the layers it was on. */
  function sortOntoLayers(kind: InstanceKind, mesh: InstancedMesh): void {
    // (what is drawn for the nearest of a kind is named after it: near-instances.ts)
    const isLeftOut = kindsLeftOut.has(kind) || namesLeftOut.has(mesh.name.replace(/, near$/, ''));
    const layersBefore = layersWhenShown.get(mesh);
    if (isLeftOut && layersBefore === undefined) {
      // (the sea's picture has sorted some onto layers of its own)
      layersWhenShown.set(mesh, mesh.layers.mask);
      mesh.layers.set(NOT_DRAWN_LAYER);
    } else if (!isLeftOut && layersBefore !== undefined) {
      mesh.layers.mask = layersBefore;
      layersWhenShown.delete(mesh);
    }
  }

  /** One mesh of a square. It shares the vertex buffers of `shape` and, for the simpler level, the instance buffers of `full`. */
  function addCellMesh(
    whole: InstancedMesh,
    shape: BufferGeometry,
    count: number,
    middle: Vector3,
    radius: number,
    parent: Group,
    full: InstancedMesh | null,
    material: Material | Material[] = whole.material,
    shadowMaterial?: Material,
  ): InstancedMesh {
    const cellShape = new BufferGeometry();
    cellShape.attributes = shape.attributes;
    cellShape.index = shape.index;
    cellShape.groups = shape.groups;
    cellShape.boundingSphere = new Sphere(new Vector3(), radius);
    const mesh = new InstancedMesh(cellShape, material, count);
    mesh.name = whole.name;
    if (full !== null) {
      mesh.instanceMatrix = full.instanceMatrix;
      mesh.instanceColor = full.instanceColor;
    } else if (whole.instanceColor !== null) {
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    }
    mesh.position.copy(middle);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorld.copy(mesh.matrix);
    // three.js switches culling off for instanced meshes; a square has known bounds.
    mesh.frustumCulled = true;
    mesh.castShadow = whole.castShadow;
    mesh.receiveShadow = whole.receiveShadow;
    mesh.renderOrder = whole.renderOrder;
    // (three.js's types say every mesh has one; most have none)
    const { customDepthMaterial } = whole as { customDepthMaterial?: Material };
    const depthMaterial = shadowMaterial ?? customDepthMaterial;
    if (depthMaterial !== undefined) mesh.customDepthMaterial = depthMaterial;
    parent.add(mesh);
    return mesh;
  }

  /** Has a kind drawn plant by plant: those the sea may reach, and the rest. */
  function gather(
    whole: InstancedMesh,
    { reach, shownWithin = 0, farther = null, closeUp = null }: SplitOptions,
    simpler: SimplerShape,
    { maySeaReach, instancesOfEach, blown }: PlantByPlant,
  ): InstancedMesh[] {
    const places = whole.instanceMatrix.array;
    const inTheSea: number[][] = [];
    const onLand: number[][] = [];
    for (let first = 0, plant = 0; first < whole.count; plant++) {
      const own = Array.from({ length: instancesOfEach?.[plant] ?? 1 }, (_, i) => first + i);
      first += own.length;
      if (own.length === 0) continue;
      const isReached = own.some((instance) => {
        const at = instance * NUMBERS_IN_A_MATRIX;
        return maySeaReach(places[at + X], places[at + Y], places[at + Z]);
      });
      (isReached ? inTheSea : onLand).push(own);
    }
    // (their corners shared here, for both groups to draw the same)
    const shapes = {
      full: shapeToDraw(whole.geometry),
      simpler: { ...simpler, shape: shapeToDraw(simpler.shape) },
      farther: farther && { ...farther, shape: shapeToDraw(farther.shape) },
      closeUp: closeUp && { ...closeUp, shape: shapeToDraw(closeUp.shape) },
    };
    return [inTheSea, onLand].flatMap((plants) => {
      if (plants.length === 0) return [];
      const group = gatherInstances(
        whole,
        { plants, shapes, reach, blown: blown ?? null, shownWithin, dotsOfView },
        squares,
      );
      gathered.push(group);
      for (const mesh of group.meshes) placesOfEach.set(mesh, group.places);
      // (a solid one's stipple is in its twin)
      for (const material of [whole.material, twinsOf(whole.material)].flat(2))
        stippled.add(material);
      return group.meshes;
    });
  }

  /** What makes the meshes of a kind's squares, each from its own instances. */
  function squareMaker(whole: InstancedMesh, options: SplitOptions) {
    const { kind, reach, simpler = null, closeUp = null, farther = null } = options;
    const { shownBeyond = 0, changesShapeIn } = options;
    const matrices = whole.instanceMatrix.array as Float32Array;
    const colours =
      whole.instanceColor === null ? null : (whole.instanceColor.array as Float32Array);
    const fullShape = shapeToDraw(whole.geometry);
    const simplerShape = simpler && shapeToDraw(simpler.shape);
    const closeUpShape = closeUp && shapeToDraw(closeUp.shape);
    const fartherShape = farther && shapeToDraw(farther.shape);

    /** The square's usual mesh, with its instances' places and colours, which its others share. */
    function makeFull(
      instances: readonly number[],
      { middle, radius }: SquarePlaced,
      parent: Group,
    ): InstancedMesh {
      const count = instances.length;
      const full = addCellMesh(whole, fullShape, count, middle, radius + reach, parent, null);
      const cellMatrices = full.instanceMatrix.array as Float32Array;
      instances.forEach((instance, index) => {
        const from = instance * NUMBERS_IN_A_MATRIX;
        const to = index * NUMBERS_IN_A_MATRIX;
        cellMatrices.set(matrices.subarray(from, from + NUMBERS_IN_A_MATRIX), to);
        // Instances are placed relative to the square's middle.
        cellMatrices[to + X] -= middle.x;
        cellMatrices[to + Y] -= middle.y;
        cellMatrices[to + Z] -= middle.z;
        if (colours !== null && full.instanceColor !== null) {
          const cellColours = full.instanceColor.array as Float32Array;
          cellColours.set(colours.subarray(instance * 3, instance * 3 + 3), index * 3);
        }
      });
      return full;
    }

    return {
      still(instances: readonly number[], placed: SquarePlaced): void {
        adopt(kind, makeFull(instances, placed, squares));
      },

      thatComesAndGoes(instances: readonly number[], placed: SquarePlaced): Square {
        const { middle, radius, shownWithin } = placed;
        const count = instances.length;
        const parent = squaresShown.groupFor(middle, shownWithin);
        const full = makeFull(instances, placed, parent);
        const addAnother = (
          shape: BufferGeometry,
          material?: Material,
          shadowMaterial?: Material,
        ): InstancedMesh => {
          const mesh = addCellMesh(
            whole,
            shape,
            count,
            middle,
            radius + reach,
            parent,
            full,
            material,
            shadowMaterial,
          );
          mesh.visible = false;
          return mesh;
        };
        const simplerMesh = simplerShape && addAnother(simplerShape);
        const closeUpMesh =
          closeUpShape && addAnother(closeUpShape, closeUp.material, closeUp.shadowMaterial);
        const fartherMesh = fartherShape && simplerMesh && addAnother(fartherShape);
        // (the simpler one goes on casting its shadows)
        if (fartherMesh !== null) fartherMesh.castShadow = false;

        // The simpler shape casts the square's shadows, whichever shape is on the screen. Where
        // that is another, the simpler one is brought out for the shadows' drawing alone: on
        // the screen it is told it has no instances, and three.js draws nothing of it. (three.js
        // 0.128 asks a mesh before and after it is drawn on the screen, and not for a shadow.)
        let simplerOnlyCasts: { now: boolean } | null = null;
        if (simplerMesh !== null && whole.castShadow) {
          const onlyCasts = { now: false };
          full.castShadow = false;
          if (closeUpMesh !== null) closeUpMesh.castShadow = false;
          simplerMesh.onBeforeRender = () => {
            if (onlyCasts.now) simplerMesh.count = 0;
          };
          simplerMesh.onAfterRender = () => {
            simplerMesh.count = count;
          };
          simplerOnlyCasts = onlyCasts;
        }

        // Each of the square's shapes that comes and goes by degrees carries how far gone it is.
        const comesAndGoesBy = (mesh: InstancedMesh) => {
          const goes = createGoes();
          for (const each of dissolves(mesh, goes, dotsOfView)) stippled.add(each);
          return goes;
        };
        const goes = {
          full: comesAndGoesBy(full),
          simpler: simplerMesh && comesAndGoesBy(simplerMesh),
          farther: fartherMesh && comesAndGoesBy(fartherMesh),
        };
        let turning: Turning | null = null;
        if (changesShapeIn !== undefined) {
          turning = createTurning(changesShapeIn, closeUpMesh && comesAndGoesBy(closeUpMesh));
        }
        for (const mesh of [full, simplerMesh, closeUpMesh, fartherMesh]) {
          if (mesh === null) continue;
          sortMadeLater?.(mesh);
          adopt(kind, mesh);
        }
        return {
          ...placed,
          full,
          simpler: simplerMesh,
          closeUp: closeUpMesh,
          farther: fartherMesh,
          goes,
          closeUpWithin: closeUp?.within ?? 0,
          turning,
          simplerBeyond: simpler?.beyond ?? 0,
          fartherBeyond: farther?.beyond ?? 0,
          shownBeyond,
          simplerOnlyCasts,
        };
      },
    };
  }

  function adopt(kind: InstanceKind, mesh: InstancedMesh): void {
    meshesOfKind[kind].push(mesh);
    sortOntoLayers(kind, mesh);
  }

  return {
    placesOfEach,

    split(whole, options) {
      const { shownWithin = 0, cellSize: side, simpler = null, closeUp = null } = options;
      const { sharedSquares = null, shareFromAboveSea = 1, plantByPlant = null } = options;
      const { kind, isMadeWhenNear = false } = options;
      if (plantByPlant !== null && simpler !== null) {
        for (const mesh of gather(whole, options, simpler, plantByPlant)) adopt(kind, mesh);
        return;
      }
      const cellSize = simpler?.cellSize ?? side ?? sharedSquares?.side ?? USUAL_CELL_SIZE;
      const matrices = whole.instanceMatrix.array as Float32Array;
      const makeSquare = squareMaker(whole, options);
      const comesAndGoes = simpler !== null || closeUp !== null || shownWithin !== 0;
      const mayWait = isMadeWhenNear && shownWithin !== 0 && !holdsEverything();
      let areAnyMade = false;
      for (const instances of byCell(matrices, whole.count, cellSize)) {
        const { middle, radius } = roundThem(matrices, instances);
        const goesBy = sharedSquares?.at(middle.x, middle.z) ?? { middle, radius };
        const placed = { middle, radius, goesBy, shownWithin, shareFromAboveSea };
        if (!comesAndGoes) {
          makeSquare.still(instances, placed);
        } else if (mayWait && areAnyMade) {
          squaresShown.addLater(placed, () => makeSquare.thatComesAndGoes(instances, placed));
        } else {
          squaresShown.add(makeSquare.thatComesAndGoes(instances, placed));
          // (one is made at once, for its shaders to be begun on with all the others)
          areAnyMade = true;
        }
      }
    },

    sortThoseMadeLater(sort) {
      sortMadeLater = sort;
    },

    update(cameraPosition, view, shadowsDue, seconds) {
      for (const group of gathered) group.update(cameraPosition, view, shadowsDue, seconds);
      squaresShown.update(cameraPosition, shadowsDue !== null, seconds);
    },

    show(kind, isShown) {
      if (isShown === !kindsLeftOut.has(kind)) return;

      if (isShown) kindsLeftOut.delete(kind);
      else kindsLeftOut.add(kind);
      for (const mesh of meshesOfKind[kind]) sortOntoLayers(kind, mesh);
    },
    isShown: (kind) => !kindsLeftOut.has(kind),
    showNamed(name, isShown) {
      if (isShown === !namesLeftOut.has(name)) return;

      if (isShown) namesLeftOut.delete(name);
      else namesLeftOut.add(name);
      for (const kind of Object.keys(meshesOfKind) as InstanceKind[]) {
        for (const mesh of meshesOfKind[kind]) sortOntoLayers(kind, mesh);
      }
    },
    isNamedShown: (name) => !namesLeftOut.has(name),
    drawWhole(isWhole) {
      isDrawnWhole = isWhole;
      for (const material of stippled) drawnWholeForNow(material, isWhole);
    },
    get isDrawnWhole() {
      return isDrawnWhole;
    },
    cutNothingOut(isNothingOut) {
      isNothingCutOut = isNothingOut;
      for (const meshes of Object.values(meshesOfKind)) {
        for (const mesh of meshes) {
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of materials) {
            const cutBelow = cutOutBelow.get(material);
            if (isNothingOut && material.alphaTest > 0) {
              cutOutBelow.set(material, material.alphaTest);
              material.alphaTest = 0;
              material.needsUpdate = true;
            } else if (!isNothingOut && cutBelow !== undefined) {
              cutOutBelow.delete(material);
              material.alphaTest = cutBelow;
              material.needsUpdate = true;
            }
          }
        }
      }
      isDrawnWhole = isNothingOut;
      for (const material of stippled) drawnWholeForNow(material, isNothingOut);
    },
    get isNothingCutOut() {
      return isNothingCutOut;
    },
    cutLeavesHard(isHard) {
      areLeavesCutHard = isHard;
      const materials = new Set(meshesOfKind.plants.flatMap(({ material }) => material));
      for (const material of materials) cutHardForNow(material, isHard);
    },
    get areLeavesCutHard() {
      return areLeavesCutHard;
    },
    meshesOf: (kind) => meshesOfKind[kind],
    adopt,
  };
}
