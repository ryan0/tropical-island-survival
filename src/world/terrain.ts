import {
  Box3,
  BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  ShaderChunk,
  Vector3,
  type BufferGeometry,
  type IUniform,
  type Material,
  type Scene,
  type Shader,
  type Texture,
  type WebGLRenderer,
  type DataTexture2DArray,
} from 'three';
import { beachRises, sheetSlidesFor } from 'virtual:wave-timing';
import type { Random } from '../core/random';
import { CAUSTICS_BRIGHTEST } from '../shaders/caustics-texture';
import { glslFloat, glslVec2, glslVec3 } from '../shaders/defines';
import { withColouring } from '../shaders/sunlight-under-water';
import { createGroundGrit } from './ground-grit';
import { createGroundTileLayers, GROUND_TILE_LAYERS } from './ground-tile-layers';
import { createGroundNoise } from './ground-noise';
import type { GroundTiles } from './ground-tiles/ground-tiles';
import { sandTileConfig } from './ground-tiles/sand-tile-config';
import { LEAST_RANK } from './ground-tiles/thing-ranks';
import type { GroundHeight, Landmarks, Point } from './landmarks';
import { stretchOfBox, type BehindLand } from '../sea/behind-land';
import { seaConfig } from '../sea/sea-config';
import type { SeaReach } from '../sea/sea-reach';
import { waterConfig } from '../sea/water-config';
import { swashDefines } from '../sea/swash-picture';
import { reefConfig } from './reef/reef-config';
import { createReefCoverPicture } from './reef-cover-picture';
import { createSandRippleSlopes } from './sand-ripples';
import type { SeaBedPicture } from './sea-bed/sea-bed-picture';
import colourShader from './terrain-colour.glsl';
import declarations from './terrain-declarations.glsl';
import { createTerrainShape, cutIntoTiles } from './terrain-shape';
import { createTurfPicture, turfPictureDefines } from './turf-picture';
import { worldConfig } from './world-config';

/** The shared uniforms the ground's colouring reads. */
const SHARED_UNIFORMS = [
  'uDebugMode',
  'uTime',
  'uSeaLevel',
  'uUnderWater',
  'uDaylight',
  'uSkyHorizon',
  'uNight',
  'uDetail',
  'uCaustics',
  'uCloudShadeMap',
  'uReefMap',
  'uTreeCover',
  'uShoreNow',
  'uWind',
  'uLightNetShare',
  'uWakeSteps',
  'uWakeWays',
  'uWader',
  'uBodyFoot',
  'uBodyHead',
  'uWakeShare',
  'uOwnShadowShare',
  'uGroundSeenDotByDot',
  'uCameraPosition',
  'uSunDirection',
  'uMoonDirection',
] as const;

export interface TerrainDependencies {
  scene: Scene;
  /** Draws the picture of the reef's cover, once. */
  renderer: WebGLRenderer;
  /** The terrain's own stream: it speckles the grit. */
  random: Random;
  /** A stream of its own for the ripples in the sea floor's sand. */
  randomOfRipples: Random;
  /** The pictures of what lies on the ground. */
  groundTiles: GroundTiles;
  /** The picture of the reef's hard floor and of lived-in sand. */
  seaBed: SeaBedPicture;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
  /** The uniforms every shader shares. They are read when the ground is first drawn. */
  uniforms: Record<string, IUniform>;
  /** The way the wind blows, level and of unit length (x, z). */
  windDirection: readonly [number, number];
  /** The side of the square the map of cloud shadows covers, in metres. */
  cloudShadeSpan: number;
}

/** The colour of each corner of the ground: sand, darker where wet, grass higher up, rock at the top. */
function cornerColours(heights: BufferAttribute, shape: BufferGeometry): Float32Array {
  const position = shape.getAttribute('position');
  const colours = new Float32Array(heights.count * 3);
  for (let i = 0; i < heights.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const height = heights.getY(i);
    const patchiness = 0.5 + 0.5 * Math.sin(x * 1.7 + z * 0.9) * Math.sin(z * 1.3 - x * 0.6);
    let red = 0.97;
    let green = 0.89;
    let blue = 0.71;
    if (height < 0.25) {
      const wetness = Math.max(0, Math.min(1, (0.25 - height) / 0.5));
      red -= 0.2 * wetness;
      green -= 0.17 * wetness;
      blue -= 0.2 * wetness;
    }
    const grass = Math.max(0, Math.min(1, (height - 1.3 - patchiness * 0.5) / 0.9));
    let grassRed = 0.26 + 0.1 * patchiness;
    let grassGreen = 0.52 + 0.1 * patchiness;
    let grassBlue = 0.2;
    const rock = Math.max(0, Math.min(1, (height - 10.5) / 2.5));
    grassRed += (0.42 - grassRed) * rock;
    grassGreen += (0.44 - grassGreen) * rock;
    grassBlue += (0.36 - grassBlue) * rock;
    red += (grassRed - red) * grass;
    green += (grassGreen - green) * grass;
    blue += (grassBlue - blue) * grass;
    colours[i * 3] = red;
    colours[i * 3 + 1] = green;
    colours[i * 3 + 2] = blue;
  }
  return colours;
}

function asVec2({ x, z }: Point): string {
  return `vec2(${x.toFixed(2)},${z.toFixed(2)})`;
}

/** The same stretches of path are written into the shader, so that grass thins out along them there too. */
function footpathStatements(landmarks: Landmarks): string {
  return landmarks.paths
    .map(
      ([from, to]) =>
        `nearest = min(nearest, distanceToSegment(p, ${asVec2(from)}, ${asVec2(to)}));`,
    )
    .join('');
}

/** How far ground under water is lit as if level, and the depths between which that comes in. */
const scatteredLight = { most: 0.7, fromDepth: 0.3, byDepth: 2.5 };

// three.js looks a dot's shadow up at the place its triangle has for it. In the picture of what
// is under the sea a dot of the ground shows another point (terrain-colour.glsl): the shadow is
// looked up there, by the shift the colouring works out.
// (It is read from three.js when the shader is made, not when this file is loaded: start-up
// changes how three.js's shaders read shadows, core/shadow-reading.ts, after that.)
const SHADOW_PLACE = 'vDirectionalShadowCoord[ i ]';
function shadowWhereShown(): string {
  const asThreeLooksItUp = ShaderChunk.shadowmask_pars_fragment;
  if (!asThreeLooksItUp.includes(SHADOW_PLACE)) {
    throw new Error("three.js no longer looks the sun's shadow up as expected");
  }
  return asThreeLooksItUp.replace(SHADOW_PLACE, `( ${SHADOW_PLACE} + groundShadowShift )`);
}
shadowWhereShown();

/**
 * Under water the sun's light comes scattered by the surface and by the water itself, from all
 * round: a wall of the sea floor that faces away from the sun is not dark as it would be in air.
 * So ground more than a little under water is lit as if it lay more nearly level. (It runs after
 * three.js has the vertex's normal and before it lights it.)
 */
const LIGHT_UNDER_WATER = `
  float lightScattered = ${glslFloat(scatteredLight.most)}
    * smoothstep(${glslFloat(scatteredLight.fromDepth)}, ${glslFloat(scatteredLight.byDepth)}, uSeaLevel - vGroundPosition.y);
  transformedNormal = normalize(mix(transformedNormal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, lightScattered));
`;

/** The picture of the reef's hard floor as the ground's shader reads it: one layer of its tiles. */
export interface ReefRockTile {
  layers: DataTexture2DArray;
  layer: number;
  /** How many metres one repeat of it covers. */
  span: number;
}

export interface Terrain {
  /** The whole ground as it is drawn from near, before it is cut into its tiles. */
  shape: BufferGeometry;
  /** What old reef rock looks like, for the corals' dead parts; none where the browser cannot read layers. */
  reefRock: ReefRockTile | null;
  /** The noise its patterns are made of (ground-noise.ts). */
  noise: Texture;
  /** Its tiles: each is left out by three.js when it is out of view. */
  tiles: Group;
  /**
   * Whether the next drawings draw the ground that lies so deep that the sea's surface always
   * covers it (sea/sea-reach.ts): the picture of what is under the sea does, and the screen
   * only when there is no surface between it and the eye (sea/under-water-picture.ts).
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
  /**
   * Its material. With the define TERRAIN_BARE (a debug switch) none of the colouring is worked
   * out: the ground is drawn in the plain colour of its corners, to read what the colouring costs.
   */
  material: MeshLambertMaterial;
  /**
   * The material of ground so high that no water ever reaches it: the colouring without all that only the
   * sea's floor, the water's edge and wet sand need. (From among the trees all the ground in view is
   * such, and every dot of it was coloured by a shader that is two thirds sea floor.)
   */
  materialOnDryLand: MeshLambertMaterial;
  /**
   * The same ground's material in the picture of what is under the sea: the colouring without all
   * that lies on dry land alone. (Most of that picture is sea floor, and every dot of it read the
   * litter, the plants and the stones of the land to throw them away.)
   */
  materialInSeaPicture: MeshLambertMaterial;
}

/** The ground and how it is coloured: sand, grass, rock, wet sand, the net of light on the sea floor. */
export function createTerrain(dependencies: TerrainDependencies): Terrain {
  const { scene, renderer, random, groundHeight, landmarks, uniforms, windDirection } =
    dependencies;
  const { groundTiles, seaBed } = dependencies;
  const { shape, orderFromAfar } = createTerrainShape(groundHeight);
  const corners = shape.getAttribute('position') as BufferAttribute;
  shape.setAttribute('color', new BufferAttribute(cornerColours(corners, shape), 3));
  shape.computeVertexNormals();
  const grit = createGroundGrit(
    random,
    createSandRippleSlopes(dependencies.randomOfRipples, worldConfig.terrain.gritSize),
  );
  const groundNoise = createGroundNoise();
  const reefCover = createReefCoverPicture(renderer);
  const turfPatterns = createTurfPicture(renderer);
  const material = new MeshLambertMaterial({ vertexColors: true, map: grit.texture });
  const defines = {
    TERRAIN_FOOTPATHS: footpathStatements(landmarks),

    REEF_MAP_SPAN: glslFloat(reefConfig.mapSpan),
    WAKE_STEPS: String(seaConfig.wake.steps),
    LAGOON_WIND_DIRECTION: glslVec2(windDirection[0], windDirection[1]),
    CLOUD_SHADE_SPAN_M: glslFloat(dependencies.cloudShadeSpan),
    CAUSTICS_BRIGHTEST: glslFloat(CAUSTICS_BRIGHTEST),
    GROUND_NOISE_PERIOD: glslFloat(worldConfig.groundNoise.period),
    REEF_COVER_SPAN: glslFloat(worldConfig.reefCoverPicture.span),
    ...turfPictureDefines,
    SHORE_ROUND_FROM: glslFloat(seaConfig.shoreRoundPicture.radiusKeptFrom),
    ...swashDefines(renderer),
    BEACH_RISES: glslFloat(beachRises()),
    SHEET_SLIDES_FOR_ONE: glslFloat(sheetSlidesFor(1)),
    TREE_COVER_SPAN: glslFloat(worldConfig.treeCoverMap.span),
    GRAVEL_LAYER: glslFloat(GROUND_TILE_LAYERS.gravel),
    LITTER_LAYER: glslFloat(GROUND_TILE_LAYERS.litter),
    LOW_PLANTS_LAYER: glslFloat(GROUND_TILE_LAYERS.lowPlants),
    SEA_BED_LAYER: glslFloat(GROUND_TILE_LAYERS.seaBed),
    SAND_LAYER: glslFloat(GROUND_TILE_LAYERS.sand),
    WRACK_LAYER: glslFloat(GROUND_TILE_LAYERS.wrack),
    THINGS_RANKS_OCTAVES: glslFloat(-Math.log2(LEAST_RANK)),
    SAND_STEEPEST: glslFloat(sandTileConfig.steepest),
    GRAVEL_TILE_SPAN: glslFloat(groundTiles.gravel.span),
    LITTER_TILE_SPAN: glslFloat(groundTiles.litter.span),
    WRACK_TILE_SPAN: glslFloat(groundTiles.wrack.span),
    LOW_PLANTS_TILE_SPAN: glslFloat(groundTiles.lowPlants.span),
    GRAVEL_FULL_COVER: glslFloat(worldConfig.groundTiles.fullCover.gravel),
    LITTER_FULL_COVER: glslFloat(worldConfig.groundTiles.fullCover.litter),
    WRACK_FULL_COVER: glslFloat(worldConfig.groundTiles.fullCover.wrack),
    LOW_PLANTS_FULL_COVER: glslFloat(worldConfig.groundTiles.fullCover.lowPlants),
    SAND_RIPPLES_SPAN: glslFloat(worldConfig.sandRipples.span),
    SEA_BED_SPAN: glslFloat(seaBed.span),
    SEA_BED_AVERAGES: `vec4(${seaBed.averages.map(glslFloat).join(',')})`,
    GRAVEL_AVERAGE_COLOUR: glslVec3(...groundTiles.gravel.averageColour),
  };
  // The big tiles, read as the layers of one picture where the browser can
  // (ground-tile-layers.ts says why).
  const bigTiles = {
    gravel: groundTiles.gravel.texture,
    litter: groundTiles.litter.texture,
    lowPlants: groundTiles.lowPlants.texture,
    seaBed: seaBed.texture,
    sand: groundTiles.sand,
    wrack: groundTiles.wrack.texture,
  };
  const tileLayers = dependencies.renderer.capabilities.isWebGL2
    ? createGroundTileLayers(bigTiles)
    : null;
  // The colouring runs inside three.js's own Lambert shader, so its lighting and shadows still apply.
  const colourTheGround = (shader: Shader, renderer: WebGLRenderer): void => {
    for (const name of SHARED_UNIFORMS) shader.uniforms[name] = uniforms[name];
    shader.uniforms.uGritAverage = { value: grit.mean };
    shader.uniforms.uGroundNoise = { value: groundNoise };
    shader.uniforms.uReefCover = { value: reefCover };
    shader.uniforms.uTurfPatterns = { value: turfPatterns };
    if (tileLayers !== null) shader.uniforms.uGroundTiles = { value: tileLayers };
    else {
      shader.uniforms.uGravelTile = { value: bigTiles.gravel };
      shader.uniforms.uLitterTile = { value: bigTiles.litter };
      shader.uniforms.uLowPlantsTile = { value: bigTiles.lowPlants };
      shader.uniforms.uSeaBed = { value: bigTiles.seaBed };
    }
    // The lines of equal depth, drawn when the sea is drained, need to know how much the depth
    // changes across a pixel, which only WebGL 2 tells without asking.
    const canMeasureAcrossPixel = renderer.capabilities.isWebGL2
      ? '#define CAN_MEASURE_ACROSS_A_PIXEL\n'
      : '';
    shader.vertexShader =
      'uniform float uSeaLevel;\nvarying vec3 vGroundPosition;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n vGroundPosition=(modelMatrix*vec4(transformed,1.)).xyz;\n${LIGHT_UNDER_WATER}`,
      );
    shader.fragmentShader =
      canMeasureAcrossPixel +
      (tileLayers !== null ? '#define GROUND_TILES_LAYERED\n' : '') +
      declarations +
      withColouring(
        shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', () =>
          shadowWhereShown(),
        ),
        // (Bare, the ground is its corners' colour with the grit: only the green of the grit's
        // picture is grit, ground-grit.ts.)
        `\n#ifndef TERRAIN_BARE\n${colourShader}\n#else\ndiffuseColor.rgb = diffuse * vColor * texelColor.g;\n#endif\n`,
      );
  };

  material.defines = defines;
  material.onBeforeCompile = colourTheGround;
  const materialOnDryLand = new MeshLambertMaterial({ vertexColors: true, map: grit.texture });
  materialOnDryLand.defines = { ...defines, ON_DRY_LAND: '' };
  materialOnDryLand.onBeforeCompile = colourTheGround;
  const materialInSeaPicture = new MeshLambertMaterial({ vertexColors: true, map: grit.texture });
  materialInSeaPicture.defines = { ...defines, INTO_SEA_PICTURE: '' };
  materialInSeaPicture.onBeforeCompile = colourTheGround;

  const tiles = new Group();
  tiles.name = 'ground tiles';
  const seaLevel = uniforms.uSeaLevel.value as number;
  const { seaReach } = dependencies;
  const tilesOfGround = cutIntoTiles(
    shape,
    orderFromAfar,
    (x, height, z) => height < seaLevel - seaReach.alwaysUnder(x, z),
    (x, height, z) => height > seaLevel + seaReach.clearAbove(x, z),
    (height) => height > seaLevel + worldConfig.terrain.dryLandAbove,
  ).map(({ shape: tileShape, cornersNotCovered, cornersClear, cornersDry, fromAfar }) => {
    // (a tile with ground of both kinds is two draws)
    const isAllDry = cornersDry === tileShape.getIndex()?.count;
    const onScreen =
      cornersDry === 0 ? material : isAllDry ? materialOnDryLand : [materialOnDryLand, material];
    if (Array.isArray(onScreen)) {
      tileShape.addGroup(0, cornersDry, 0);
      tileShape.addGroup(cornersDry, Infinity, 1);
    }
    const tile = new Mesh<BufferGeometry, Material | Material[]>(tileShape, onScreen);
    tile.name = 'ground';
    tile.matrixAutoUpdate = false;
    tile.receiveShadow = true;
    // Drawn after the plants, rocks and props: its costly colouring is then skipped wherever they hide
    // the ground.
    tile.renderOrder = 1;
    tiles.add(tile);
    const corners = tileShape.getIndex()?.count ?? 0;
    // (the tile from afar, shown only while the picture of what is under the sea is drawn)
    let tileFromAfar: Mesh | null = null;
    if (fromAfar !== null) {
      tileFromAfar = new Mesh(fromAfar, materialInSeaPicture);
      tileFromAfar.name = 'ground from afar';
      tileFromAfar.matrixAutoUpdate = false;
      tileFromAfar.renderOrder = 1;
      tileFromAfar.visible = false;
      tiles.add(tileFromAfar);
    }
    const { center, radius } = tileShape.boundingSphere ?? { center: new Vector3(), radius: 0 };
    // (what matters of it in the picture under the sea is no higher than the water)
    const underWater = stretchOfBox(
      tileShape.boundingBox ?? new Box3(),
      waterConfig.behindLand.standsUpTo.ocean,
    );
    return {
      tile,
      onScreen,
      cornersNotCovered,
      cornersClear,
      corners,
      tileFromAfar,
      center,
      radius,
      underWater,
    };
  });
  scene.add(tiles);
  return {
    shape,
    reefRock: tileLayers && {
      layers: tileLayers,
      layer: GROUND_TILE_LAYERS.seaBed,
      span: seaBed.span,
    },
    noise: groundNoise,
    tiles,
    material,
    materialOnDryLand,
    materialInSeaPicture,
    drawWhatSeaCovers(isDrawn) {
      for (const { tile, onScreen, cornersNotCovered, tileFromAfar } of tilesOfGround) {
        tile.material = onScreen;
        tile.geometry.setDrawRange(0, isDrawn ? Infinity : cornersNotCovered);
        // (a tile with nothing to draw is not handed to the graphics card at all)
        tile.visible = isDrawn || cornersNotCovered > 0;
        if (tileFromAfar !== null) tileFromAfar.visible = false;
      }
    },
    drawWhatWaterLetsThrough(eye, hidesBeyond) {
      for (const { tile, center, radius } of tilesOfGround) {
        if (eye.distanceTo(center) - radius > hidesBeyond) tile.visible = false;
      }
    },
    drawWhatSeaReaches(eye, behindLand) {
      const { coarserBeyond } = worldConfig.terrain;
      for (const each of tilesOfGround) {
        const { tile, cornersClear, corners, tileFromAfar } = each;
        // (Behind the ring of land there is no water to see it through.)
        const isHidden = behindLand.hides(each.underWater);
        const isFar =
          tileFromAfar !== null && eye.distanceTo(each.center) - each.radius > coarserBeyond;
        tile.material = materialInSeaPicture;
        tile.geometry.setDrawRange(cornersClear, Infinity);
        tile.visible = !isFar && !isHidden && corners > cornersClear;
        if (tileFromAfar !== null) tileFromAfar.visible = isFar && !isHidden;
      }
    },
  };
}
