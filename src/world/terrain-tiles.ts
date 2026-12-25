import { Box3, Mesh, Vector3, type BufferGeometry, type Group, type Material } from 'three';
import { letShapeGoOnceSent } from '../core/let-go-once-sent';
import { createStillGroup } from '../core/still-group';
import { stretchOfBox, type BehindLand } from '../sea/behind-land';
import type { SeaReach } from '../sea/sea-reach';
import { waterConfig } from '../sea/water-config';
import { cutIntoTiles, type GroundTile } from './terrain-cutting';
import type { TerrainMaterials } from './terrain-materials';
import type { TerrainShape } from './terrain-shape';
import { worldConfig } from './world-config';

// The ground as it stands in the scene: a mesh for each of its tiles, and what of them each
// drawing of the scene leaves out.

const config = worldConfig.terrain;

/** What of the ground the next drawing shows. One of these is called before each. */
export interface TerrainDrawing {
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
    isDry: (height) => height > seaLevel + config.dryLandAbove,
  }).map((tile) => {
    const { shape, cornersNotCovered, cornersClear, fromAfar } = tile;
    const onScreen = materialsOf(tile, materials);
    const mesh = createTileMesh(shape, onScreen);
    mesh.name = 'ground';
    mesh.receiveShadow = true;
    meshes.add(mesh);
    // (shown only while the picture of what is under the sea is drawn)
    let meshFromAfar: Mesh | null = null;
    if (fromAfar !== null) {
      meshFromAfar = createTileMesh(fromAfar, materials.inSeaPicture);
      meshFromAfar.name = 'ground from afar';
      meshFromAfar.visible = false;
      meshes.add(meshFromAfar);
    }
    const { center, radius } = shape.boundingSphere ?? { center: new Vector3(), radius: 0 };
    // (what matters of it in the picture under the sea is no higher than the water)
    const underWater = stretchOfBox(
      shape.boundingBox ?? new Box3(),
      waterConfig.behindLand.standsUpTo.ocean,
    );
    return {
      mesh,
      meshFromAfar,
      onScreen,
      cornersNotCovered,
      cornersClear,
      corners: shape.getIndex()?.count ?? 0,
      center,
      radius,
      underWater,
    };
  });

  return {
    meshes,
    drawWhatSeaCovers(isDrawn) {
      for (const { mesh, onScreen, cornersNotCovered, meshFromAfar } of tiles) {
        mesh.material = onScreen;
        mesh.geometry.setDrawRange(0, isDrawn ? Infinity : cornersNotCovered);
        // (a tile with nothing to draw is not handed to the graphics card at all)
        mesh.visible = isDrawn || cornersNotCovered > 0;
        if (meshFromAfar !== null) meshFromAfar.visible = false;
      }
    },
    drawWhatSeaReaches(eye, behindLand) {
      for (const each of tiles) {
        const { mesh, meshFromAfar, cornersClear, corners, center, radius } = each;
        // (Behind the ring of land there is no water to see it through.)
        const isHidden = behindLand.hides(each.underWater);
        const isFar =
          meshFromAfar !== null && eye.distanceTo(center) - radius > config.coarserBeyond;
        mesh.material = materials.inSeaPicture;
        mesh.geometry.setDrawRange(cornersClear, Infinity);
        mesh.visible = !isFar && !isHidden && corners > cornersClear;
        if (meshFromAfar !== null) meshFromAfar.visible = isFar && !isHidden;
      }
    },
    drawWhatWaterLetsThrough(eye, hidesBeyond) {
      for (const { mesh, center, radius } of tiles) {
        if (eye.distanceTo(center) - radius > hidesBeyond) mesh.visible = false;
      }
    },
  };
}

function createTileMesh(shape: BufferGeometry, material: Material | Material[]): Mesh {
  letShapeGoOnceSent(shape);
  const mesh: Mesh = new Mesh(shape, material);
  mesh.matrixAutoUpdate = false;
  // Drawn after the plants, rocks and props: its costly colouring is then skipped wherever they
  // hide the ground.
  mesh.renderOrder = 1;
  return mesh;
}

/** What a tile is drawn with on the screen. One with dry land and other ground both is two draws. */
function materialsOf(
  { shape, cornersDry }: GroundTile,
  { anywhere, onDryLand }: TerrainMaterials,
): Material | Material[] {
  if (cornersDry === 0) return anywhere;
  if (cornersDry === shape.getIndex()?.count) return onDryLand;
  shape.addGroup(0, cornersDry, 0);
  shape.addGroup(cornersDry, Infinity, 1);
  return [onDryLand, anywhere];
}
