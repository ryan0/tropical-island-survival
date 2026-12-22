import { DoubleSide, ShaderMaterial, type IUniform } from 'three';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { skyConfig } from '../sky/sky-config';
import { reefConfig } from '../world/reef/reef-config';
import { breakerPath } from './breaker-shapes';
import breakerVertexShader from './breaker.vert.glsl';
import bandVertexShader from './lagoon-shore-band.vert.glsl';
import { foamPictureDefines } from './foam-picture';
import { GENTLE_FLOOR_SPAN } from './gentle-floor-picture';
import { seaConfig } from './sea-config';
import { waterConfig } from './water-config';
import fragmentShader from './water.frag.glsl';
import vertexShader from './water.vert.glsl';
import wavesShader from './waves.glsl';

/**
 * The sheets of water, all coloured by one shader: the wave mesh over the reef that the vertex
 * shader moves, the open sea beyond it that it moves too, the flat far sea (which is also the calm
 * water of the lagoon), the band along the lagoon's shore that lifts into small waves in a high
 * wind, and the breaker's own mesh, which draws the strip round a breaking wave's crest.
 */
export type WaterSheet = 'far sea' | 'open sea' | 'wave mesh' | 'lagoon shore band' | 'breaker';

export interface WaterMaterialsDependencies {
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  /** The side of the square the map of cloud shadows covers, in metres. */
  cloudShadeSpan: number;
  /** The way the wind blows, level and of unit length (x, z). */
  windDirection: readonly [number, number];
  /** Metres a second a swell makes in the open sea (sea-floor-pictures.ts). */
  openSeaSpeed: number;
  /**
   * Whether the picture of what is under the sea keeps smaller, softer copies of itself
   * (under-water-picture.ts's canPictureBeSoftened).
   */
  isPictureSoftened: boolean;
  /** Whether there is a picture of the foam lying on the sea (foam-picture.ts). */
  isFoamKept: boolean;
}

export interface WaterMaterials {
  create: (sheet: WaterSheet) => ShaderMaterial;
  /**
   * Draws none of the sea's surfaces while off: for the picture of what is under the sea, which
   * the surfaces read and so may not be drawn into.
   */
  show(isShown: boolean): void;
  /** The wave model's defines, for another shader that includes it (crest-line.ts). */
  waveDefines: Readonly<Record<string, string>>;
  /** The same with the numbers of the breaker's cross-sections, for one that includes breaker-front.glsl. */
  breakerDefines: Readonly<Record<string, string>>;
  /** The wave model as the shader has it, ready to compile on its own: the tests compare it with the program's copy. */
  waveShaderSource: () => string;
}

// The speed the open sea's shaded swell lines travel at, in metres a second, as water.frag.glsl has it.
const OPEN_SEA_LINES_SPEED = 4.95;
// The channel of the floor picture that holds each swell's delay.
const DELAY_CHANNELS = ['x', 'y'];

/** One SWELL(...) of waves.glsl for each swell, with the config's numbers. */
function swellsDefine(): string {
  return seaConfig.swells
    .map((swell, index) => {
      const numbers = [swell.period, swell.size, swell.variety, swell.canPlunge, swell.runUp];
      const towards = glslVec2(...swell.towards);
      return `SWELL(swell${index},${DELAY_CHANNELS[index]},${towards},${numbers.map(glslFloat).join(',')})`;
    })
    .join(' ');
}

/**
 * One MODELLED_SWELL_LINE(...) of water.frag.glsl for each swell, added together: the swell as
 * the far sea shades it, out past the wave mesh. Its slope is the swell's steepness in deep water.
 */
function modelledSwellDefine(openSeaSpeed: number): string {
  return seaConfig.swells
    .map((swell, index) => {
      const slope = (0.75 * swell.size * ((Math.PI * 2) / swell.period)) / openSeaSpeed;
      const channel = DELAY_CHANNELS[index];
      const numbers = [swell.period, swell.variety].map(glslFloat).join(',');
      const slopeNow = `${glslFloat(slope)}*uSwellStrengths.${channel}`;
      return `MODELLED_SWELL_LINE(${glslVec2(...swell.towards)},${channel},${slopeNow},${numbers})`;
    })
    .join('+');
}

/** One SWELL_LINE(...) of water.frag.glsl for each family of the open sea's lines, added together. */
function openSeaLinesDefine(): string {
  return seaConfig.openSeaLines
    .map((lines) => {
      const numbers = [
        (1.25 * lines.amplitude * lines.frequency) / OPEN_SEA_LINES_SPEED,
        lines.setPace,
        lines.variety,
        lines.frequency,
        lines.crests,
        lines.phase,
      ];
      return `SWELL_LINE(${numbers.map(glslFloat).join(',')})`;
    })
    .join('+');
}

export function createWaterMaterials(dependencies: WaterMaterialsDependencies): WaterMaterials {
  const { uniforms, windDirection } = dependencies;
  const meshRows = waterConfig.waveMesh.rows;
  const [mainSwell] = seaConfig.swells;
  const waveDefines = {
    SWELLS: swellsDefine(),
    MAIN_SWELL_TOWARDS: glslVec2(...mainSwell.towards),
    MAIN_SWELL_PERIOD: glslFloat(mainSwell.period),
    MAIN_SWELL_SIZE: glslFloat(mainSwell.size),
    MAIN_SWELL_VARIETY: glslFloat(mainSwell.variety),
    MAIN_SWELL_CAN_PLUNGE: glslFloat(mainSwell.canPlunge),
    BREAK_LINE_ALONG: glslFloat(seaConfig.reefBreak),
    CREST_SECONDS_BEFORE: glslFloat(seaConfig.crestPicture.secondsBefore),
    CREST_SECONDS_AFTER: glslFloat(seaConfig.crestPicture.secondsAfter),
    SEA_PICTURE_SPAN: glslFloat(seaConfig.floorPicture.span),
    FLOOR_HEIGHT_SPAN: glslFloat(seaConfig.floorHeightPicture.span),
    SHORE_ROUND_FROM: glslFloat(seaConfig.shoreRoundPicture.radiusKeptFrom),
    WAVE_MESH_FADES_FROM: glslFloat(meshRows.outerEdge - meshRows.swellFadesOver),
    WAVE_MESH_ENDS: glslFloat(meshRows.outerEdge),
    OPEN_SEA_SPEED: glslFloat(dependencies.openSeaSpeed),
  };
  const band = waterConfig.lagoonShoreBand;
  // (for the breaker's own mesh and the cloud its white water throws up)
  const shapeDefines = {
    SHAPE_PLACES: glslFloat(seaConfig.breakerShapes.places),
    SHAPE_FIRST_STAGE: glslFloat(seaConfig.breakerShapes.firstStage),
    SHAPE_LAST_STAGE: glslFloat(seaConfig.breakerShapes.lastStage),
    SHAPE_FACE_ENDS: glslFloat(breakerPath.faceEnds),
    SHAPE_UNDERSIDE_ENDS: glslFloat(breakerPath.undersideEnds),
    SHAPE_TIP_ENDS: glslFloat(breakerPath.tipEnds),
    SHAPE_BURST_FORMED_BY: glslFloat(breakerPath.burstFormedBy),
    WIND_BLOWS: glslVec2(windDirection[0], windDirection[1]),
  };
  const defines = {
    ...waveDefines,
    MODELLED_SWELL: modelledSwellDefine(dependencies.openSeaSpeed),
    WATER_SWELL: openSeaLinesDefine(),
    LONG_SWELL_SLOPE: glslFloat((seaConfig.longSwell * 0.7) / OPEN_SEA_LINES_SPEED),
    REEF_MAP_SPAN: glslFloat(reefConfig.mapSpan),
    WAKE_STEPS: String(seaConfig.wake.steps),
    GENTLE_FLOOR_SPAN: glslFloat(GENTLE_FLOOR_SPAN),
    GENTLE_FLOOR_FALLS: glslFloat(seaConfig.gentleFloorPicture.fallsNoFasterThan),
    // (Land may be left out of the picture of what is under the sea from this height over the still sea
    // (sea-reach.ts); less a hand, by which the floor's picture and its triangles disagree.)
    LAND_NOT_IN_PICTURE_ABOVE: glslFloat(
      Math.min(
        seaConfig.underWaterPicture.clearOfTheSea.withinOuterShore,
        seaConfig.underWaterPicture.clearOfTheSea.offshore,
      ) - 0.15,
    ),
    OBSTACLE_FOAM_REACH: glslFloat(waterConfig.surfObstacles.foamReach),
    OBSTACLE_FOAM_REACH_BY_RADIUS: glslFloat(waterConfig.surfObstacles.foamReachByRadius),
    CLOUD_SHADE_SPAN_M: glslFloat(dependencies.cloudShadeSpan),
    USUAL_WIND: glslFloat(skyConfig.wind.usualBreeze),
    BAND_UP_BEACH: glslFloat(band.rows.first),
    BAND_SHOWN_WITHIN: glslFloat(band.shownWithin),
    LAGOON_WIND_DIRECTION: glslVec2(windDirection[0], windDirection[1]),
    SWELL_0_TOWARDS: glslVec2(...seaConfig.swells[0].towards),
    SWELL_1_TOWARDS: glslVec2(...seaConfig.swells[1].towards),
    SWELL_0_PERIOD: glslFloat(seaConfig.swells[0].period),
    SWELL_1_PERIOD: glslFloat(seaConfig.swells[1].period),
    ...foamPictureDefines,
    // (for the breaker's own mesh)
    BILLOWS_STEEPEST: glslFloat(seaConfig.billowsPicture.steepest),
    ...shapeDefines,
  };

  const made: ShaderMaterial[] = [];
  return {
    waveDefines,
    breakerDefines: { ...waveDefines, ...shapeDefines },

    show(isShown) {
      for (const material of made) material.visible = isShown;
    },

    create(sheet) {
      const isWaveMesh = sheet === 'wave mesh';
      const isBand = sheet === 'lagoon shore band';
      const isBreaker = sheet === 'breaker';
      const isMovedByWaves = isWaveMesh || isBreaker || sheet === 'open sea';
      const material = new ShaderMaterial({
        // uIsFlatSheet: 1 leaves the sheet flat. uIsShoreBand: 1 for the band.
        uniforms: {
          uIsFlatSheet: { value: isMovedByWaves ? 0 : 1 },
          uIsShoreBand: { value: isBand ? 1 : 0 },
          ...uniforms,
        },
        // (Each sheet is compiled with only what it can show: water.frag.glsl says what these switch on.)
        defines: {
          ...defines,
          // (the ground's height read from its picture, where the graphics card could draw one)
          ...(uniforms.uFloorHeight.value === null ? {} : { WATER_FLOOR_FROM_PICTURE: '' }),
          ...(uniforms.uGentleFloor.value === null ? {} : { WATER_HAS_GENTLE_FLOOR: '' }),
          WATER_SHORE_FROM_PICTURE: '',
          ...(dependencies.isPictureSoftened ? { WATER_PICTURE_HAS_SOFTER_COPIES: '' } : {}),
          UNDER_WATER_PICTURE_SHARE: glslFloat(seaConfig.underWaterPicture.shareOfScreen),
          ...(isWaveMesh || isBreaker
            ? { WATER_STANDS_STEEP: '', RIPPLES_CLIMB: glslFloat(seaConfig.ripplesClimb) }
            : {}),
          ...((isWaveMesh || isBreaker) && dependencies.isFoamKept ? { WATER_KEEPS_FOAM: '' } : {}),
          ...(isBreaker ? { WATER_IS_BREAKER: '' } : {}),
        },
        transparent: true,
        extensions: { derivatives: true },
        // The far sea lies under everything and must not hide what is drawn after it.
        depthWrite: sheet !== 'far sea',
        fog: false,
        side: DoubleSide,
        polygonOffset: sheet !== 'far sea',
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
        vertexShader: isBreaker ? breakerVertexShader : isBand ? bandVertexShader : vertexShader,
        fragmentShader,
      });
      made.push(material);
      return material;
    },

    waveShaderSource() {
      const lines = Object.entries(waveDefines).map(([name, value]) => `#define ${name} ${value}`);
      return `${lines.join('\n')}\n${wavesShader}`;
    },
  };
}
