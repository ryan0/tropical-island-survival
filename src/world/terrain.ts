import type { BufferGeometry, Group, Scene, Texture } from 'three';
import type { SeaReach } from '../sea/sea-reach';
import type { GroundHeight } from './landmarks';
import {
  createTerrainMaterials,
  type ReefRockTile,
  type TerrainMaterialsDependencies,
} from './terrain-materials';
import { createTerrainShape } from './terrain-shape';
import { createTerrainTiles, type TerrainDrawing } from './terrain-tiles';

// The ground: its shape (terrain-shape.ts), cut into tiles that are drawn or left out one by one
// (terrain-cutting.ts, terrain-tiles.ts), and how it is coloured (terrain-materials.ts, which puts
// terrain-colour.glsl into three.js's shader).

export interface TerrainDependencies extends TerrainMaterialsDependencies {
  scene: Scene;
  groundHeight: GroundHeight;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
}

export interface Terrain extends TerrainDrawing {
  /** The whole ground as it is drawn from near, before it is cut into its tiles. */
  shape: BufferGeometry;
  tiles: Group;
  /** What old reef rock looks like, for the corals' dead parts; none where the browser cannot read layers. */
  reefRock: ReefRockTile | null;
  /** The noise its patterns are made of (ground-noise.ts). */
  noise: Texture;
  /**
   * With `isBare` (a debug switch) none of the colouring is worked out for the screen: the ground
   * is drawn as plain sand, to read what the colouring costs.
   */
  drawBare(isBare: boolean): void;
}

export function createTerrain(dependencies: TerrainDependencies): Terrain {
  const { scene, groundHeight, seaReach, uniforms } = dependencies;
  const ground = createTerrainShape(groundHeight);
  ground.shape.computeVertexNormals();
  const materials = createTerrainMaterials(dependencies);
  const { meshes, ...drawing } = createTerrainTiles(
    ground,
    materials,
    uniforms.uSeaLevel.value as number,
    seaReach,
  );
  scene.add(meshes);
  // (The tiles have the rest of it: of the whole ground nothing is asked but where its triangles lie.)
  ground.shape.deleteAttribute('normal');
  ground.shape.deleteAttribute('uv');
  return {
    ...drawing,
    shape: ground.shape,
    tiles: meshes,
    reefRock: materials.reefRock,
    noise: materials.noise,
    drawBare: (isBare) => {
      materials.drawBare(isBare);
    },
  };
}
