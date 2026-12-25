import {
  MeshLambertMaterial,
  ShaderChunk,
  type DataTexture2DArray,
  type IUniform,
  type Shader,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { beachRises, sheetSlidesFor } from 'virtual:wave-timing';
import type { Random } from '../core/random';
import { PLACE_IN_SHADOW_PICTURE } from '../core/shadow-reading';
import { seaConfig } from '../sea/sea-config';
import { swashDefines } from '../sea/swash-picture';
import { CAUSTICS_BRIGHTEST } from '../shaders/caustics-texture';
import { glslFloat, glslVec2, glslVec3 } from '../shaders/defines';
import { withColouring } from '../shaders/sunlight-under-water';
import { createGroundGrit } from './ground-grit';
import { createGroundNoise } from './ground-noise';
import { createGroundTileLayers, GROUND_TILE_LAYERS } from './ground-tile-layers';
import type { GroundTiles } from './ground-tiles/ground-tiles';
import { sandTileConfig } from './ground-tiles/sand-tile-config';
import { LEAST_RANK } from './ground-tiles/thing-ranks';
import type { Landmarks, Point } from './landmarks';
import { createReefCoverPicture } from './reef-cover-picture';
import { reefConfig } from './reef/reef-config';
import { createSandRippleSlopes } from './sand-ripples';
import type { SeaBedPicture } from './sea-bed/sea-bed-picture';
import colourShader from './terrain-colour.glsl';
import declarations from './terrain-declarations.glsl';
import { createTurfPicture, turfPictureDefines } from './turf-picture';
import { worldConfig } from './world-config';

// The ground's materials: three.js's own Lambert, so that its lighting and shadows still apply,
// with the colouring of terrain-colour.glsl put into it and the pictures and numbers that reads.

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

/** How far ground under water is lit as if level, and the depths between which that comes in. */
const scatteredLight = { most: 0.7, fromDepth: 0.3, byDepth: 2.5 };

const BARE_SAND = glslVec3(0.78, 0.74, 0.62);

export interface TerrainMaterialsDependencies {
  /** Draws the pictures of the reef's cover and of the turf's patterns, once. */
  renderer: WebGLRenderer;
  /** The terrain's own stream: it speckles the grit. */
  random: Random;
  /** A stream of its own for the ripples in the sea floor's sand. */
  randomOfRipples: Random;
  /** The pictures of what lies on the ground. */
  groundTiles: GroundTiles;
  /** The picture of the reef's hard floor and of lived-in sand. */
  seaBed: SeaBedPicture;
  landmarks: Landmarks;
  /** The uniforms every shader shares. They are read when the ground is first drawn. */
  uniforms: Record<string, IUniform>;
  /** The way the wind blows, level and of unit length (x, z). */
  windDirection: readonly [number, number];
  /** The side of the square the map of cloud shadows covers, in metres. */
  cloudShadeSpan: number;
}

/** The picture of the reef's hard floor as the ground's shader reads it: one layer of its tiles. */
export interface ReefRockTile {
  layers: DataTexture2DArray;
  layer: number;
  /** How many metres one repeat of it covers. */
  span: number;
}

export interface TerrainMaterials {
  /** The whole colouring. */
  anywhere: MeshLambertMaterial;
  /**
   * For ground no part of which lies under the still sea, the beach that the waves run up and down:
   * the colouring without the sea's floor, which is half of it.
   */
  aboveStillSea: MeshLambertMaterial;
  /**
   * For ground so high that no water ever reaches it: the colouring without all that only the
   * sea's floor, the water's edge and wet sand need. (From among the trees all the ground in view is
   * such, and every dot of it was coloured by a shader that is two thirds sea floor.)
   */
  onDryLand: MeshLambertMaterial;
  /**
   * For the picture of what is under the sea: the colouring without all that lies on dry land
   * alone. (Most of that picture is sea floor, and every dot of it read the litter, the plants and
   * the stones of the land to throw them away.)
   */
  inSeaPicture: MeshLambertMaterial;
  /** What old reef rock looks like, for the corals' dead parts; none where the browser cannot read layers. */
  reefRock: ReefRockTile | null;
  /** The noise the ground's patterns are made of (ground-noise.ts). */
  noise: Texture;
  /**
   * With `isBare` (a debug switch) none of the colouring is worked out for the screen: the ground
   * is drawn as plain sand, to read what the colouring costs.
   */
  drawBare(isBare: boolean): void;
}

export function createTerrainMaterials(
  dependencies: TerrainMaterialsDependencies,
): TerrainMaterials {
  const { renderer, uniforms, groundTiles, seaBed } = dependencies;
  const { isWebGL2 } = renderer.capabilities;
  const grit = createGroundGrit(
    dependencies.random,
    createSandRippleSlopes(dependencies.randomOfRipples, worldConfig.terrain.gritSize),
  );
  const noise = createGroundNoise();
  const reefCover = createReefCoverPicture(renderer);
  const turfPatterns = createTurfPicture(renderer);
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
  const tileLayers = isWebGL2 ? createGroundTileLayers(bigTiles) : null;

  const colourTheGround = (shader: Shader): void => {
    for (const name of SHARED_UNIFORMS) shader.uniforms[name] = uniforms[name];
    shader.uniforms.uGritAverage = { value: grit.mean };
    shader.uniforms.uGroundNoise = { value: noise };
    shader.uniforms.uReefCover = { value: reefCover };
    shader.uniforms.uTurfPatterns = { value: turfPatterns };
    if (tileLayers !== null) shader.uniforms.uGroundTiles = { value: tileLayers };
    else {
      shader.uniforms.uGravelTile = { value: bigTiles.gravel };
      shader.uniforms.uLitterTile = { value: bigTiles.litter };
      shader.uniforms.uLowPlantsTile = { value: bigTiles.lowPlants };
      shader.uniforms.uSeaBed = { value: bigTiles.seaBed };
    }
    shader.vertexShader = withGroundPosition(shader.vertexShader);
    shader.fragmentShader =
      // (how much a value changes across a pixel, which only WebGL 2 tells without asking)
      (isWebGL2 ? '#define CAN_MEASURE_ACROSS_A_PIXEL\n' : '') +
      (tileLayers !== null ? '#define GROUND_TILES_LAYERED\n' : '') +
      `${declarations}\n` +
      withColouring(
        shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', () =>
          shadowWhereShown(),
        ),
        `\n#ifndef TERRAIN_BARE\n${colourShader}\n#else\ndiffuseColor.rgb = ${BARE_SAND};\n#endif\n`,
      );
  };

  const defines = definesFor(dependencies);
  const createMaterial = (program: Record<string, string>) => {
    const material = new MeshLambertMaterial({ map: grit.texture });
    material.defines = { ...defines, ...program };
    material.onBeforeCompile = colourTheGround;
    return material;
  };
  const anywhere = createMaterial({});
  const aboveStillSea = createMaterial({ ABOVE_STILL_SEA: '' });
  const onDryLand = createMaterial({ ABOVE_STILL_SEA: '', ON_DRY_LAND: '' });
  return {
    anywhere,
    aboveStillSea,
    onDryLand,
    inSeaPicture: createMaterial({ INTO_SEA_PICTURE: '' }),
    reefRock: tileLayers && {
      layers: tileLayers,
      layer: GROUND_TILE_LAYERS.seaBed,
      span: seaBed.span,
    },
    noise,
    drawBare(isBare) {
      for (const material of [anywhere, aboveStillSea, onDryLand]) {
        material.defines = { ...material.defines, TERRAIN_BARE: isBare ? '' : false };
        material.needsUpdate = true;
      }
    },
  };
}

/** What the program tells the ground's shader. */
function definesFor(dependencies: TerrainMaterialsDependencies): Record<string, string> {
  const { renderer, groundTiles, seaBed, landmarks, windDirection } = dependencies;
  const { fullCover } = worldConfig.groundTiles;
  return {
    TERRAIN_FOOTPATHS: footpathStatements(landmarks),

    REEF_MAP_SPAN: glslFloat(reefConfig.mapSpan),
    WAKE_STEPS: String(seaConfig.wake.steps),
    WIND_BLOWS: glslVec2(windDirection[0], windDirection[1]),
    CLOUD_SHADE_SPAN_M: glslFloat(dependencies.cloudShadeSpan),
    CAUSTICS_BRIGHTEST: glslFloat(CAUSTICS_BRIGHTEST),
    GROUND_NOISE_PERIOD: glslFloat(worldConfig.groundNoise.period),
    REEF_COVER_SPAN: glslFloat(worldConfig.reefCoverPicture.span),
    ...turfPictureDefines,
    TREE_COVER_SPAN: glslFloat(worldConfig.treeCoverMap.span),

    SHORE_ROUND_FROM: glslFloat(seaConfig.shoreRoundPicture.radiusKeptFrom),
    ...swashDefines(renderer),
    BEACH_RISES: glslFloat(beachRises()),
    SHEET_SLIDES_FOR_ONE: glslFloat(sheetSlidesFor(1)),

    GRAVEL_LAYER: glslFloat(GROUND_TILE_LAYERS.gravel),
    LITTER_LAYER: glslFloat(GROUND_TILE_LAYERS.litter),
    LOW_PLANTS_LAYER: glslFloat(GROUND_TILE_LAYERS.lowPlants),
    SEA_BED_LAYER: glslFloat(GROUND_TILE_LAYERS.seaBed),
    SAND_LAYER: glslFloat(GROUND_TILE_LAYERS.sand),
    WRACK_LAYER: glslFloat(GROUND_TILE_LAYERS.wrack),
    GRAVEL_TILE_SPAN: glslFloat(groundTiles.gravel.span),
    LITTER_TILE_SPAN: glslFloat(groundTiles.litter.span),
    WRACK_TILE_SPAN: glslFloat(groundTiles.wrack.span),
    LOW_PLANTS_TILE_SPAN: glslFloat(groundTiles.lowPlants.span),
    SEA_BED_SPAN: glslFloat(seaBed.span),
    SAND_RIPPLES_SPAN: glslFloat(worldConfig.sandRipples.span),
    GRAVEL_FULL_COVER: glslFloat(fullCover.gravel),
    LITTER_FULL_COVER: glslFloat(fullCover.litter),
    WRACK_FULL_COVER: glslFloat(fullCover.wrack),
    LOW_PLANTS_FULL_COVER: glslFloat(fullCover.lowPlants),
    THINGS_RANKS_OCTAVES: glslFloat(-Math.log2(LEAST_RANK)),
    SAND_STEEPEST: glslFloat(sandTileConfig.steepest),
    SEA_BED_AVERAGES: `vec4(${seaBed.averages.map(glslFloat).join(',')})`,
    GRAVEL_AVERAGE_COLOUR: glslVec3(...groundTiles.gravel.averageColour),
  };
}

/** The same stretches of path are written into the shader, so that litter and plants thin out along them there too. */
function footpathStatements(landmarks: Landmarks): string {
  const asVec2 = ({ x, z }: Point) => `vec2(${x.toFixed(2)},${z.toFixed(2)})`;
  return landmarks.paths
    .map(
      ([from, to]) =>
        `nearest = min(nearest, distanceToSegment(p, ${asVec2(from)}, ${asVec2(to)}));`,
    )
    .join('');
}

/**
 * Hands the colouring where on the ground a dot lies; and lights ground under water as the water
 * leaves the light: scattered by the surface and by the water itself, it comes from all round, and a
 * wall of the sea floor that faces away from the sun is not dark as it would be in air. So ground
 * more than a little under water is lit as if it lay more nearly level. (This stands after three.js
 * has the corner's normal and before it lights it.)
 */
function withGroundPosition(vertexShader: string): string {
  return (
    'uniform float uSeaLevel;\nvarying vec3 vGroundPosition;\n' +
    vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
  vGroundPosition=(modelMatrix*vec4(transformed,1.)).xyz;
  float lightScattered = ${glslFloat(scatteredLight.most)}
    * smoothstep(${glslFloat(scatteredLight.fromDepth)}, ${glslFloat(scatteredLight.byDepth)}, uSeaLevel - vGroundPosition.y);
  transformedNormal = normalize(mix(transformedNormal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, lightScattered));
`,
    )
  );
}

// three.js looks a dot's shadow up at the place its triangle has for it. In the picture of what
// is under the sea a dot of the ground shows another point (ground-colour/point-shown.glsl): the
// shadow is looked up there, by the shift the colouring works out.
// (It is read from three.js when the shader is made, not when this file is loaded: start-up
// changes how three.js's shaders read shadows, core/shadow-reading.ts, after that.)
function shadowWhereShown(): string {
  const asThreeLooksItUp = ShaderChunk.shadowmask_pars_fragment;
  if (!asThreeLooksItUp.includes(PLACE_IN_SHADOW_PICTURE)) {
    throw new Error("three.js no longer looks the sun's shadow up as expected");
  }
  return asThreeLooksItUp.replace(
    PLACE_IN_SHADOW_PICTURE,
    `( ${PLACE_IN_SHADOW_PICTURE} + groundShadowShift )`,
  );
}
