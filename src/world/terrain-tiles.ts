import { Box3, BufferGeometry, Mesh, Vector3, type Group, type Material } from 'three';
import { letShapeGoOnceSent } from '../core/let-go-once-sent';
import { createStillGroup } from '../core/still-group';
import { stretchOfBox, type BehindLand } from '../sea/behind-land';
import type { SeaReach } from '../sea/sea-reach';
import { waterConfig } from '../sea/water-config';
import { cutIntoTiles } from './terrain-cutting';
import type { TerrainMaterials } from './terrain-materials';
import type { TerrainShape } from './terrain-shape';
import { worldConfig } from './world-config';

// The ground as it stands in the scene: a mesh for each of its tiles, and what of them each
// drawing of the scene leaves out.

const config = worldConfig.terrain;
// Where the ground comes in the order things are drawn (three.js's renderOrder): after the plants, rocks and props, so that
// its costly colouring is skipped wherever they hide it; that far off after all that is nearer, which three.js would
// see to only among things of one material; or after the last of the sea's sheets as they are drawn after the land, and
// before the sky (sea/water-config.ts).
const DRAWN_AFTER_PLANTS = 1;
const DRAWN_AFTER_NEARER_GROUND = 2;
const DRAWN_AFTER_SEA = 8;

/** What of the ground the next drawing shows. */
export interface TerrainDrawing {
  /**
   * First in a frame. Near the eye each kind of ground is drawn with the shader made for it; a tile further off has few
   * dots, and is one draw with the shader for them all.
   *
   * And where the sea is drawn after the land (sea/sea-drawn-when.ts) the shallows round the eye come after them both:
   * all the floor under the waves about an eye that wades was coloured first, by the dearest shader there is on land, and
   * then covered. (Only those round the eye: a shore far off hides more of the sea behind it than the sea hides of it.)
   */
  arrangeFor(eye: Vector3, isSeaAfterLand: boolean): void;
  // One of these before each drawing:
  /**
   * For a drawing onto the screen. Whether it shows the ground that lies so deep that the sea's
   * surface always covers it (sea/sea-reach.ts): only when there is no surface between it and the
   * eye (sea/under-water-picture.ts).
   */
  drawWhatSeaCovers(isDrawn: boolean): void;
  /**
   * For the drawing that follows, the picture of what is under the sea: the ground is drawn but
   * for what the sea never reaches, which is never behind its surface (all of the land was
   * drawn into that picture, on every frame); and a tile far from the eye is drawn in its
   * coarser triangles, which that picture, a share of the screen's size, cannot tell from the
   * finer (the sea's floor was a quarter of every frame's triangles).
   */
  drawWhatSeaReaches(eye: Vector3, behindLand: BehindLand): void;
  /**
   * For the drawing that follows, onto the screen for an eye under water: leaves out every tile
   * no part of which is within so many metres of the eye, where the water hides it. (All the
   * ground the view took in was drawn, out to the far side of the atoll.)
   */
  drawWhatWaterLetsThrough(eye: Vector3, hidesBeyond: number): void;
}

export interface TerrainTiles extends TerrainDrawing {
  /** Each is left out by three.js when it is out of view. */
  meshes: Group;
}

export function createTerrainTiles(
  ground: TerrainShape,
  materials: TerrainMaterials,
  seaLevel: number,
  seaReach: SeaReach,
): TerrainTiles {
  const meshes = createStillGroup();
  meshes.name = 'ground tiles';
  const tiles = cutIntoTiles(ground, {
    isAlwaysCovered: (x, height, z) => height < seaLevel - seaReach.alwaysUnder(x, z),
    isAlwaysClear: (x, height, z) => height > seaLevel + seaReach.clearAbove(x, z),
    isAboveStillSea: (height) => height > seaLevel,
    isDry: (height) => height > seaLevel + config.dryLandAbove,
  }).map((tile) => {
    const { shape, cornersDry, cornersClear, cornersAboveStillSea, cornersNotCovered } = tile;
    const { anywhere, aboveStillSea, onDryLand, inSeaPicture } = materials;
    const cornersInAll = shape.getIndex()?.count ?? 0;
    const dryLand = createPart(shape, 0, cornersDry, onDryLand);
    const beach = createPart(shape, cornersDry, cornersAboveStillSea, aboveStillSea);
    const shallows = createPart(shape, cornersAboveStillSea, cornersInAll, anywhere);
    // (shown only while the picture of what is under the sea is drawn)
    const floor = createPart(shape, cornersClear, cornersInAll, inSeaPicture);
    const floorFromAfar = tile.fromAfar && createTileMesh(tile.fromAfar, inSeaPicture);
    if (floorFromAfar !== null) floorFromAfar.name = 'ground from afar';
    for (const mesh of [dryLand, beach, shallows, floor, floorFromAfar]) {
      if (mesh !== null) meshes.add(mesh);
    }
    const { center, radius } = shape.boundingSphere ?? {
      center: new Vector3(),
      radius: 0,
    };
    return {
      dryLand,
      beach,
      shallows,
      shallowsFrom: cornersAboveStillSea,
      cornersNotCovered,
      isOneDraw: false,
      floor,
      floorFromAfar,
      center,
      radius,
      // (what matters of it in the picture under the sea is no higher than the water)
      underWater: stretchOfBox(
        shape.boundingBox ?? new Box3(),
        waterConfig.behindLand.standsUpTo.ocean,
      ),
    };
  });

  return {
    meshes,
    arrangeFor(eye, isSeaAfterLand) {
      for (const tile of tiles) {
        const { shallows, center, radius } = tile;
        if (shallows === null) continue;
        const metresOff = eye.distanceTo(center) - radius;
        tile.isOneDraw = metresOff > config.oneDrawBeyond;
        if (tile.isOneDraw) shallows.renderOrder = DRAWN_AFTER_NEARER_GROUND;
        else if (isSeaAfterLand && metresOff < 0) shallows.renderOrder = DRAWN_AFTER_SEA;
        else shallows.renderOrder = DRAWN_AFTER_PLANTS;
      }
    },
    drawWhatSeaCovers(isDrawn) {
      for (const tile of tiles) {
        const { dryLand, beach, shallows, isOneDraw, cornersNotCovered } = tile;
        show(dryLand, !isOneDraw);
        show(beach, !isOneDraw);
        const from = isOneDraw ? 0 : tile.shallowsFrom;
        // (a tile with nothing to draw is not handed to the graphics card at all)
        show(shallows, isDrawn || cornersNotCovered > from);
        shallows?.geometry.setDrawRange(from, isDrawn ? Infinity : cornersNotCovered - from);
        show(tile.floor, false);
        show(tile.floorFromAfar, false);
      }
    },
    drawWhatSeaReaches(eye, behindLand) {
      for (const tile of tiles) {
        const { floor, floorFromAfar } = tile;
        hideFromScreen(tile);
        // (Behind the ring of land there is no water to see it through.)
        const isHidden = behindLand.hides(tile.underWater);
        const metresOff = eye.distanceTo(tile.center) - tile.radius;
        const isFar = floorFromAfar !== null && metresOff > config.coarserBeyond;
        show(floor, !isFar && !isHidden);
        show(floorFromAfar, isFar && !isHidden);
      }
    },
    drawWhatWaterLetsThrough(eye, hidesBeyond) {
      for (const tile of tiles) {
        if (eye.distanceTo(tile.center) - tile.radius > hidesBeyond) hideFromScreen(tile);
      }
    },
  };
}

function show(mesh: Mesh | null, isShown: boolean): void {
  if (mesh !== null) mesh.visible = isShown;
}

/** The meshes of a tile that are drawn onto the screen. */
type OnScreen = Record<'dryLand' | 'beach' | 'shallows', Mesh | null>;

function hideFromScreen({ dryLand, beach, shallows }: OnScreen): void {
  show(dryLand, false);
  show(beach, false);
  show(shallows, false);
}

/** A mesh of some of a tile's triangles, from one of their corners up to another; null for none. */
function createPart(
  shape: BufferGeometry,
  from: number,
  to: number,
  material: Material,
): Mesh | null {
  if (from === to) return null;
  const part = new BufferGeometry();
  part.attributes = shape.attributes;
  part.index = shape.index;
  part.boundingSphere = shape.boundingSphere;
  part.setDrawRange(from, to - from);
  const mesh = createTileMesh(part, material);
  mesh.name = 'ground';
  mesh.receiveShadow = true;
  return mesh;
}

function createTileMesh(shape: BufferGeometry, material: Material): Mesh {
  letShapeGoOnceSent(shape);
  const mesh: Mesh = new Mesh(shape, material);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = DRAWN_AFTER_PLANTS;
  return mesh;
}
