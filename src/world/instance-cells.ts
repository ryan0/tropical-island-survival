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
import {
  createGoes,
  DISSOLVES_OVER,
  dissolvingByStipple,
  drawnWholeForNow,
  GOES_ATTRIBUTE,
  setGoes,
} from './dissolving';
import { lengthOfSides, mix, smoothstep } from '../core/maths';
import { gatherInstances, type GatheredInstances, type ShadowsBox } from './gathered-instances';
import { drawnInTurn } from './nearest-first';
import { withCornersShared } from './shared-corners';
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
}

export interface InstanceCells {
  /** Adds the mesh's instances to the scene, square by square. Returns the meshes it made. */
  split(mesh: InstancedMesh, options: SplitOptions): InstancedMesh[];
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
  /**
   * A cost switch: whether three.js sets every square's attributes once, and not again at each
   * draw (tools/three-patches-plugin.ts). It does, but for the switch.
   */
  readonly keepBindings: boolean;
  setKeepBindings(areKept: boolean): void;
}

/** The shapes of a square that changes them by time, the finest first. */
const CLOSE_UP = 0;
const FULL = 1;
const SIMPLER = 2;

interface Turning {
  /** Seconds a change takes. */
  takes: number;
  standsAs: number;
  turnsInto: number;
  /** How much of the change is done, 0 to 1. */
  done: number;
  goesOfCloseUp: InstancedBufferAttribute | null;
}

interface Cell {
  full: InstancedMesh;
  simpler: InstancedMesh | null;
  closeUp: InstancedMesh | null;
  farther: InstancedMesh | null;
  /** How far gone the full shape, the simpler one and the furthest are drawn (dissolving.ts). */
  goes: {
    full: InstancedBufferAttribute;
    simpler: InstancedBufferAttribute | null;
    farther: InstancedBufferAttribute | null;
  };
  closeUpWithin: number;
  /** For a square whose shapes change places by time: which it stands in, and which it is turning into. */
  turning: Turning | null;
  middle: Vector3;
  radius: number;
  /** Whether it was in sight at the last update, for one whose shapes change places by time. */
  isShown: boolean;
  /** The square by which it comes and goes: itself, or a wider one it shares with others. */
  goesBy: { middle: Vector3; radius: number };
  simplerBeyond: number;
  fartherBeyond: number;
  shownWithin: number;
  shownBeyond: number;
  shareFromAboveSea: number;
  /**
   * For a square whose simpler shape casts its shadows: whether that shape is there for the
   * shadows alone, and draws nothing on the screen (the full shape is on it).
   */
  simplerOnlyCasts: { now: boolean } | null;
}

/**
 * The squares of one stretch of ground that are shown to one distance, whatever their kinds.
 * three.js walks through every object of the scene for each picture and each shadow it draws,
 * shown or not: a block none of whose squares is near enough to be shown is passed over as one.
 * (The corals round the whole atoll had doubled the scene, to sixteen thousand objects, and a
 * frame's own program took a fifth longer, over land as over the reef: 22 December 2026.)
 */
interface Block {
  group: Group;
  middle: Vector3;
  /** Further from its middle than this, none of its squares is shown. */
  reach: number;
  cells: Cell[];
}

const BLOCK_SIZE = 64;
const USUAL_CELL_SIZE = 64;
// A layer the camera does not draw: a kind that is left out is put on it. (Not `visible`, which says
// which of a square's two shapes is drawn.)
const NOT_DRAWN_LAYER = 31;
// `shareFromAboveSea` comes in between these heights of the eye (m above the still sea).
const WELL_ABOVE_SEA = { from: 0.4, to: 3 };
// A square that changes its shape by time takes its nearer one again only this much nearer (m), or an eye
// that the swell rocks would have it change to and fro; and at once if the eye has leapt further than this
// since the frame before, for then nobody saw it as it was.
const HOLDS_ON_FOR = 0.3;
// (an eye this high above the still sea, m, until it is this low again, has its nearer shapes only this near)
const OVER_THE_SEA = { from: 1, to: 0.6 };
const NEAR_OVER_THE_SEA = 3;
const A_LEAP = 1;
const NUMBERS_IN_A_MATRIX = 16;
// Where in an instance's matrix its position is.
const X = 12;
const Y = 13;
const Z = 14;

/** `dotsOfView`: the shared uniform the stipple goes by (dissolving.ts). */
export function createInstanceCells(scene: Scene, dotsOfView: IUniform): InstanceCells {
  // Only the squares that change with distance; the rest are left to three.js.
  const blocks = new Map<string, Block>();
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
  let keepBindings = true;
  /** Where the eye was at the last update, and whether it has leapt since. */
  const eyeBefore = new Vector3(Infinity, 0, 0);
  let hasLeapt = false;
  let isOverTheSea = false;
  const layersWhenShown = new Map<InstancedMesh, number>();
  // The squares stand still, and where each is in the world is worked out once, as it is made.
  // (three.js works it out for every object of the scene afresh at every frame: with the
  // island's two thousand squares that was a fifth of the program's own time.)
  const squares = new Group();
  squares.name = 'squares';
  squares.matrixAutoUpdate = false;
  squares.updateMatrixWorld = () => undefined;
  scene.add(squares);

  /** The block a square is in that stands here and is shown so far off (0: however far). */
  function blockAt(middle: Vector3, shownWithin: number): Block {
    const [across, down] = [Math.floor(middle.x / BLOCK_SIZE), Math.floor(middle.z / BLOCK_SIZE)];
    const key = `${shownWithin} ${across} ${down}`;
    const existing = blocks.get(key);
    if (existing !== undefined) return existing;
    const block: Block = {
      group: new Group(),
      middle: new Vector3((across + 0.5) * BLOCK_SIZE, 0, (down + 0.5) * BLOCK_SIZE),
      reach: 0,
      cells: [],
    };
    blocks.set(key, block);
    squares.add(block.group);
    return block;
  }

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
    // (its shape object is its own, with its own instances: tools/three-patches-plugin.ts)
    mesh.userData.keepsItsBindings = keepBindings;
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

  function putInTurn(cell: Cell, distance: number): void {
    const turn = drawnInTurn(distance);
    cell.full.renderOrder = turn;
    if (cell.simpler !== null) cell.simpler.renderOrder = turn;
    if (cell.farther !== null) cell.farther.renderOrder = turn;
    if (cell.closeUp !== null) cell.closeUp.renderOrder = turn;
  }

  /** Shows a square that is drawn only from a distance on, where another shape gives way to it. */
  function updateFarCell(cell: Cell, distance: number, shownBeyond: number): void {
    const cameIn = Math.min(1, Math.max(0, 1 + (distance - shownBeyond) / DISSOLVES_OVER));
    const gone = Math.min(1, Math.max(0, 1 + (distance - cell.shownWithin) / DISSOLVES_OVER));
    cell.full.visible = cameIn > 0 && gone < 1;
    if (gone > 0) setGoes(cell.goes.full, gone, false);
    else setGoes(cell.goes.full, 1 - cameIn, true);
  }

  /** Shows a square whose shapes change places by time: one of them, or two while it turns from one into the other. */
  function updateTurning(
    cell: Cell,
    turning: Turning,
    distance: number,
    goneFromSight: number,
    seconds: number,
  ): void {
    const holdsOnTo = (shape: number) => (turning.standsAs === shape ? HOLDS_ON_FOR : 0);
    const reach = (within: number) => (isOverTheSea ? Math.min(within, NEAR_OVER_THE_SEA) : within);
    const isClose = distance < reach(cell.closeUpWithin) + holdsOnTo(CLOSE_UP);
    const isFar = distance > reach(cell.simplerBeyond) - holdsOnTo(SIMPLER);
    const wanted =
      cell.closeUp !== null && isClose ? CLOSE_UP : cell.simpler !== null && isFar ? SIMPLER : FULL;
    // (what was out of sight is as it should be at once)
    const isUnseen = hasLeapt || !cell.isShown;
    cell.isShown = goneFromSight < 1;
    if (isUnseen) turning.standsAs = turning.turnsInto = wanted;
    if (turning.turnsInto === turning.standsAs && wanted !== turning.standsAs) {
      turning.turnsInto = wanted;
      turning.done = 0;
    }
    const isTurning = turning.turnsInto !== turning.standsAs;
    if (isTurning) {
      // (back again, if the eye has turned back)
      turning.done += ((wanted === turning.standsAs ? -1 : 1) * seconds) / turning.takes;
      if (turning.done >= 1) turning.standsAs = turning.turnsInto;
      else if (turning.done <= 0) turning.turnsInto = turning.standsAs;
    }
    showTurning(cell.closeUp, turning.goesOfCloseUp, CLOSE_UP, turning, goneFromSight);
    showTurning(cell.full, cell.goes.full, FULL, turning, goneFromSight);
    showTurning(cell.simpler, cell.goes.simpler, SIMPLER, turning, goneFromSight);
  }

  function showTurning(
    mesh: InstancedMesh | null,
    goes: InstancedBufferAttribute | null,
    shape: number,
    { standsAs, turnsInto, done }: Turning,
    goneFromSight: number,
  ): void {
    if (mesh === null || goes === null) return;

    mesh.visible = goneFromSight < 1 && (shape === standsAs || shape === turnsInto);
    if (!mesh.visible) return;
    if (standsAs === turnsInto || goneFromSight > 0) setGoes(goes, goneFromSight, false);
    else if (shape === standsAs) setGoes(goes, done, false);
    else setGoes(goes, 1 - done, true);
  }

  /** Shows the shape of one square that belongs at the eye's distance from it. */
  function updateCell(
    cell: Cell,
    cameraPosition: Vector3,
    areShadowsDue: boolean,
    seconds: number,
  ): void {
    const distance = cameraPosition.distanceTo(cell.middle) - cell.radius;
    putInTurn(cell, distance);
    const goesByDistance =
      cell.goesBy.middle === cell.middle
        ? distance
        : cameraPosition.distanceTo(cell.goesBy.middle) - cell.goesBy.radius;
    const share =
      cell.shareFromAboveSea === 1
        ? 1
        : mix(
            1,
            cell.shareFromAboveSea,
            smoothstep(WELL_ABOVE_SEA.from, WELL_ABOVE_SEA.to, cameraPosition.y),
          );
    if (cell.shownBeyond > 0) {
      updateFarCell(cell, goesByDistance, cell.shownBeyond * share);
      return;
    }
    const shownWithin = cell.shownWithin * share;
    // How far it has gone from sight altogether, over the last of the way to where it is
    // shown no more; and how far its full shape has given way to its simpler one.
    const goneFromSight =
      shownWithin === 0
        ? 0
        : Math.min(1, Math.max(0, 1 + (goesByDistance - shownWithin) / DISSOLVES_OVER));
    if (cell.turning !== null) {
      updateTurning(cell, cell.turning, distance, goneFromSight, seconds);
      return;
    }
    const fullGone =
      cell.simpler === null
        ? 0
        : Math.min(1, Math.max(0, 1 + (distance - cell.simplerBeyond) / DISSOLVES_OVER));
    const isShown = goneFromSight < 1;
    const isCloseUp = cell.closeUp !== null && distance < cell.closeUpWithin;
    cell.full.visible = isShown && fullGone < 1 && !isCloseUp;
    if (cell.closeUp !== null) cell.closeUp.visible = isShown && isCloseUp;
    if (cell.simpler === null || cell.goes.simpler === null) {
      setGoes(cell.goes.full, goneFromSight, false);
      return;
    }
    setGoes(cell.goes.full, fullGone, false);
    // (the simpler shape takes the dots the full one leaves; and it is the one that goes
    // from sight, far beyond where the two change places)
    // (and where there is a third shape, it is that one, and the simpler one gives way to it
    // as the full one did to the simpler)
    const simplerGone =
      cell.farther === null
        ? 0
        : Math.min(1, Math.max(0, 1 + (distance - cell.fartherBeyond) / DISSOLVES_OVER));
    if (cell.farther !== null && cell.goes.farther !== null) {
      cell.farther.visible = isShown && simplerGone > 0;
      if (goneFromSight > 0) setGoes(cell.goes.farther, goneFromSight, false);
      else setGoes(cell.goes.farther, 1 - simplerGone, true);
    }
    if (simplerGone > 0) setGoes(cell.goes.simpler, simplerGone, false);
    else if (goneFromSight > 0) setGoes(cell.goes.simpler, goneFromSight, false);
    else setGoes(cell.goes.simpler, 1 - fullGone, true);

    const isOnScreen = fullGone > 0 && simplerGone < 1;
    const casts = areShadowsDue && cell.simplerOnlyCasts !== null;
    cell.simpler.visible = isShown && (isOnScreen || casts);
    if (cell.simplerOnlyCasts !== null) cell.simplerOnlyCasts.now = !isOnScreen;
  }

  /** Has a kind drawn plant by plant: those the sea may reach, and the rest. */
  function gather(
    whole: InstancedMesh,
    { reach, shownWithin = 0, farther = null, closeUp = null }: SplitOptions,
    simpler: SimplerShape,
    { maySeaReach, instancesOfEach }: PlantByPlant,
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
    return [inTheSea, onLand].flatMap((plants) => {
      if (plants.length === 0) return [];
      const shapes = { full: whole.geometry, simpler, farther, closeUp };
      const group = gatherInstances(
        whole,
        { plants, shapes, reach, shownWithin, dotsOfView },
        squares,
      );
      gathered.push(group);
      for (const mesh of group.meshes) placesOfEach.set(mesh, group.places);
      for (const material of [whole.material].flat()) stippled.add(material);
      return group.meshes;
    });
  }

  return {
    placesOfEach,

    split(whole, options) {
      const { kind, reach, shownWithin = 0, cellSize: side, simpler = null } = options;
      const { closeUp = null, farther = null, sharedSquares = null } = options;
      const { shownBeyond = 0, shareFromAboveSea = 1, plantByPlant = null } = options;
      const { changesShapeIn } = options;
      if (plantByPlant !== null && simpler !== null) {
        const meshes = gather(whole, options, simpler, plantByPlant);
        meshesOfKind[kind].push(...meshes);
        return meshes;
      }
      const cellSize = simpler?.cellSize ?? side ?? sharedSquares?.side ?? USUAL_CELL_SIZE;
      const matrices = whole.instanceMatrix.array as Float32Array;
      const colours =
        whole.instanceColor === null ? null : (whole.instanceColor.array as Float32Array);

      const instancesByCell = new Map<string, number[]>();
      for (let i = 0; i < whole.count; i++) {
        const at = i * NUMBERS_IN_A_MATRIX;
        const key = `${Math.floor(matrices[at + X] / cellSize)},${Math.floor(matrices[at + Z] / cellSize)}`;
        const instances = instancesByCell.get(key);
        if (instances === undefined) instancesByCell.set(key, [i]);
        else instances.push(i);
      }

      const fullShape = withCornersShared(whole.geometry);
      const simplerShape = simpler === null ? null : withCornersShared(simpler.shape);
      const closeUpShape = closeUp === null ? null : withCornersShared(closeUp.shape);
      const fartherShape = farther === null ? null : withCornersShared(farther.shape);
      const made: InstancedMesh[] = [];
      const comesAndGoes = simpler !== null || closeUp !== null || shownWithin !== 0;
      for (const instances of instancesByCell.values()) {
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

        const goesBy = sharedSquares?.at(middle.x, middle.z) ?? { middle, radius };

        const count = instances.length;
        const block = comesAndGoes ? blockAt(middle, shownWithin) : null;
        const parent = block?.group ?? squares;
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
        made.push(full);

        let simplerMesh: InstancedMesh | null = null;
        if (simplerShape !== null) {
          simplerMesh = addCellMesh(
            whole,
            simplerShape,
            count,
            middle,
            radius + reach,
            parent,
            full,
          );
          simplerMesh.visible = false;
          made.push(simplerMesh);
        }
        let closeUpMesh: InstancedMesh | null = null;
        if (closeUp !== null && closeUpShape !== null) {
          closeUpMesh = addCellMesh(
            whole,
            closeUpShape,
            count,
            middle,
            radius + reach,
            parent,
            full,
            closeUp.material,
            closeUp.shadowMaterial,
          );
          closeUpMesh.visible = false;
          made.push(closeUpMesh);
        }
        let fartherMesh: InstancedMesh | null = null;
        if (fartherShape !== null && simplerMesh !== null) {
          fartherMesh = addCellMesh(
            whole,
            fartherShape,
            count,
            middle,
            radius + reach,
            parent,
            full,
          );
          fartherMesh.visible = false;
          // (the simpler one goes on casting its shadows)
          fartherMesh.castShadow = false;
          made.push(fartherMesh);
        }
        // The simpler shape casts the square's shadows, whichever shape is on the screen. Where
        // that is another, the simpler one is brought out for the shadows' drawing alone: on
        // the screen it is told it has no instances, and three.js draws nothing of it. (three.js
        // 0.128 asks a mesh before and after it is drawn on the screen, and not for a shadow.)
        let simplerOnlyCasts: { now: boolean } | null = null;
        if (simplerMesh !== null && whole.castShadow) {
          const onlyCasts = { now: false };
          const casting = simplerMesh;
          full.castShadow = false;
          if (closeUpMesh !== null) closeUpMesh.castShadow = false;
          casting.onBeforeRender = () => {
            if (onlyCasts.now) casting.count = 0;
          };
          casting.onAfterRender = () => {
            casting.count = count;
          };
          simplerOnlyCasts = onlyCasts;
        }
        if (block !== null) {
          // Each of the square's shapes that comes and goes by degrees carries how far gone it
          // is: in a list of attributes of its own, the shape's own being every square's.
          const goes = {
            full: createGoes(),
            simpler: simplerMesh === null ? null : createGoes(),
            farther: fartherMesh === null ? null : createGoes(),
          };
          full.geometry.attributes = { ...full.geometry.attributes, [GOES_ATTRIBUTE]: goes.full };
          dissolvingByStipple(full.material, dotsOfView);
          for (const each of [full.material].flat()) stippled.add(each);
          if (simplerMesh !== null && goes.simpler !== null) {
            simplerMesh.geometry.attributes = {
              ...simplerMesh.geometry.attributes,
              [GOES_ATTRIBUTE]: goes.simpler,
            };
            dissolvingByStipple(simplerMesh.material, dotsOfView);
            for (const each of [simplerMesh.material].flat()) stippled.add(each);
          }
          if (fartherMesh !== null && goes.farther !== null) {
            fartherMesh.geometry.attributes = {
              ...fartherMesh.geometry.attributes,
              [GOES_ATTRIBUTE]: goes.farther,
            };
          }
          let turning: Turning | null = null;
          if (changesShapeIn !== undefined) {
            const goesOfCloseUp = closeUpMesh === null ? null : createGoes();
            if (closeUpMesh !== null && goesOfCloseUp !== null) {
              closeUpMesh.geometry.attributes = {
                ...closeUpMesh.geometry.attributes,
                [GOES_ATTRIBUTE]: goesOfCloseUp,
              };
            }
            const [standsAs, turnsInto, done] = [FULL, FULL, 0];
            turning = { takes: changesShapeIn, standsAs, turnsInto, done, goesOfCloseUp };
          }
          const shownTo = shownWithin === 0 ? Infinity : shownWithin;
          block.reach = Math.max(
            block.reach,
            block.middle.distanceTo(goesBy.middle) + goesBy.radius + shownTo,
          );
          block.cells.push({
            full,
            simpler: simplerMesh,
            closeUp: closeUpMesh,
            farther: fartherMesh,
            goes,
            closeUpWithin: closeUp?.within ?? 0,
            turning,
            isShown: false,
            middle,
            radius,
            goesBy,
            simplerBeyond: simpler?.beyond ?? 0,
            fartherBeyond: farther?.beyond ?? 0,
            shownWithin,
            shownBeyond,
            shareFromAboveSea,
            simplerOnlyCasts,
          });
        }
      }
      meshesOfKind[kind].push(...made);
      return made;
    },

    update(cameraPosition, view, shadowsDue, seconds) {
      for (const group of gathered) group.update(cameraPosition, view, shadowsDue, seconds);
      const areShadowsDue = shadowsDue !== null;
      hasLeapt = !(cameraPosition.distanceTo(eyeBefore) < A_LEAP);
      eyeBefore.copy(cameraPosition);
      const { from, to } = OVER_THE_SEA;
      isOverTheSea = cameraPosition.y > (isOverTheSea && !hasLeapt ? to : from);
      for (const block of blocks.values()) {
        const isNear = cameraPosition.distanceTo(block.middle) < block.reach;
        block.group.visible = isNear;
        if (!isNear) continue;
        for (const cell of block.cells) updateCell(cell, cameraPosition, areShadowsDue, seconds);
      }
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
    adopt(kind, mesh) {
      meshesOfKind[kind].push(mesh);
    },

    get keepBindings() {
      return keepBindings;
    },
    setKeepBindings(areKept) {
      keepBindings = areKept;
      for (const meshes of Object.values(meshesOfKind)) {
        for (const mesh of meshes) mesh.userData.keepsItsBindings = areKept;
      }
    },
  };
}
