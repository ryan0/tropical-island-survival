import { DoubleSide, ShaderMaterial, type IUniform, type Material } from 'three';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { skyConfig } from '../sky/sky-config';
import { reefConfig } from '../world/reef/reef-config';
import { breakerPath, breakerShapesOnScale } from './breaker-shapes';
import breakerVertexShader from './breaker.vert.glsl';
import bandVertexShader from './lagoon-shore-band.vert.glsl';
import { crestBands } from './crest-picture';
import { crestStateDefines } from './crest-state-picture';
import { foamPictureDefines } from './foam-picture';
import { GENTLE_FLOOR_SPAN } from './gentle-floor-picture';
import { seaConfig } from './sea-config';
import { waterConfig } from './water-config';
import fragmentShader from './water.frag.glsl';
import vertexShader from './water.vert.glsl';
import wavesShader from './waves.glsl';

/** What the sea's shader is built for: only what the eye can now meet (see `suit`). */
export interface SeaAsSeen {
  isEyeUnderWater: boolean;
  /** The wind's strength, 0 to 1. */
  wind: number;
  /** Whether a debug mode asks for colours of its own (`uDebugMode` 3 and 4). */
  showsDebugColours: boolean;
  /** Whether any of the night is there: the moon, its light and the dark. */
  hasNight: boolean;
  /** Whether someone's wake is on the water. */
  hasWake: boolean;
}

/**
 * The sheets of water, all coloured by one shader: the wave mesh over the reef that the vertex
 * shader moves, the open sea beyond it that it moves too, the flat far sea, the lagoon that the wind's chop moves, the
 * band along the lagoon's shore that lifts into small waves in a high wind, and the breaker's own
 * mesh, which draws the strip round a breaking wave's crest.
 */
export type WaterSheet =
  | 'far sea'
  | 'lagoon'
  | 'open sea'
  | 'wave mesh'
  | 'wave mesh near the eye'
  | 'lagoon shore band'
  | 'breaker';

export interface WaterMaterialsDependencies {
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  /** The side of the square the map of cloud shadows covers, in metres. */
  cloudShadeSpan: number;
  /** The way the wind blows, level and of unit length (x, z). */
  windDirection: readonly [number, number];
  /** The trains of the wind's chop (chop.ts). */
  chopDefines: Readonly<Record<string, string>>;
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
  /**
   * Has the shader built for what the eye can now meet: the surface from above or from below, and
   * what a high wind raises only in one. (Ryan's phone pays for the length of a shader
   * and not only for what of it runs: with the underside, the white horses and the debug colours
   * all in it, and none of them running, a frame took 3 to 6 ms more, 23 December 2026.)
   */
  suit(seen: SeaAsSeen): void;
  /**
   * Has `build` called with the shader suited to each thing the eye can meet in turn, so that
   * none is built as it is first met: that takes a phone long enough to be seen as a halt.
   */
  buildForAll(build: (isWaters: (material: Material) => boolean) => void): void;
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
  const { reef: crestsOnReef, shore: crestsOnShore } = seaConfig.crestPicture.breaks;
  const waveDefines = {
    ...dependencies.chopDefines,
    SWELLS: swellsDefine(),
    MAIN_SWELL_TOWARDS: glslVec2(...mainSwell.towards),
    MAIN_SWELL_PERIOD: glslFloat(mainSwell.period),
    MAIN_SWELL_SIZE: glslFloat(mainSwell.size),
    MAIN_SWELL_VARIETY: glslFloat(mainSwell.variety),
    MAIN_SWELL_CAN_PLUNGE: glslFloat(mainSwell.canPlunge),
    BREAK_LINES_ALONG: glslVec2(seaConfig.reefBreak, seaConfig.shoreBreak),
    CREST_SECONDS_BEFORE: glslVec2(crestsOnReef.secondsBefore, crestsOnShore.secondsBefore),
    CREST_SECONDS_AFTER: glslVec2(crestsOnReef.secondsAfter, crestsOnShore.secondsAfter),
    CREST_BANDS: `vec4(${crestBands().map(glslFloat).join(',')})`,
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
    SHAPES_ON_SCALE: glslFloat(breakerShapesOnScale),
    SHAPE_FIRST_STAGE: glslFloat(seaConfig.breakerShapes.firstStage),
    SHAPE_LAST_STAGE: glslFloat(seaConfig.breakerShapes.lastStage),
    SHAPE_FACE_ENDS: glslFloat(breakerPath.faceEnds),
    SHAPE_UNDERSIDE_ENDS: glslFloat(breakerPath.undersideEnds),
    SHAPE_TIP_ENDS: glslFloat(breakerPath.tipEnds),
    SHAPE_BURST_FORMED_BY: glslFloat(breakerPath.burstFormedBy),
    SHAPE_ROLLER_DOWN_BY: glslFloat(breakerPath.rollerDownBy),
    SHAPE_LIP_FILLS_IN: glslFloat(breakerPath.lipFillsIn),
    WIND_BLOWS: glslVec2(windDirection[0], windDirection[1]),
    ...crestStateDefines,
  };
  const defines = {
    ...waveDefines,
    MODELLED_SWELL: modelledSwellDefine(dependencies.openSeaSpeed),
    WATER_SWELL: openSeaLinesDefine(),
    LONG_SWELL_SLOPE: glslFloat((seaConfig.longSwell * 0.7) / OPEN_SEA_LINES_SPEED),
    REEF_MAP_SPAN: glslFloat(reefConfig.mapSpan),
    WAKE_STEPS: String(seaConfig.wake.steps),
    GENTLE_FLOOR_SPAN: glslFloat(GENTLE_FLOOR_SPAN),
    RIPPLES_CLIMB: glslFloat(seaConfig.ripplesClimb),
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
    WHITECAPS_FROM_WIND: glslFloat(waterConfig.whiteHorsesFromWind),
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

  /** The defines that say what can now be met, and whether each is set. */
  const met = {
    WATER_SEEN_FROM_BELOW: false,
    WATER_HAS_WHITECAPS: false,
    // (its shore's strip, for the mesh that has it in a high wind: water-config.ts, highWindFrom)
    WATER_LEAVES_SHORE_BAND: false,
    WATER_SHOWS_DEBUG_COLOURS: false,
    WATER_ON_A_PLAIN_DAY: false,
  };
  function setMet(define: keyof typeof met, isMet: boolean): void {
    if (met[define] === isMet) return;
    met[define] = isMet;
    for (const material of made) {
      // (only the lagoon's sheets read this one, and each define set builds a shader more)
      if (define === 'WATER_LEAVES_SHORE_BAND' && !('WATER_IS_LAGOON' in material.defines))
        continue;
      // (three.js leaves out a define whose value is false, and keeps each shader it has built)
      material.defines[define] = isMet ? '' : false;
      material.needsUpdate = true;
    }
  }
  function suit(seen: SeaAsSeen): void {
    const { isEyeUnderWater, wind, showsDebugColours } = seen;
    const hasWhitecaps = wind > waterConfig.whiteHorsesFromWind;
    const isShoreBandShown = wind > waterConfig.highWindFrom;
    const isPlainDay = !seen.hasNight && !seen.hasWake && hasWhitecaps;
    setMet('WATER_SEEN_FROM_BELOW', isEyeUnderWater);
    setMet('WATER_HAS_WHITECAPS', !isEyeUnderWater && hasWhitecaps);
    setMet('WATER_LEAVES_SHORE_BAND', !isEyeUnderWater && isShoreBandShown);
    setMet('WATER_SHOWS_DEBUG_COLOURS', !isEyeUnderWater && showsDebugColours);
    setMet('WATER_ON_A_PLAIN_DAY', !isEyeUnderWater && isPlainDay);
  }

  return {
    waveDefines,
    breakerDefines: { ...waveDefines, ...shapeDefines },

    show(isShown) {
      for (const material of made) material.visible = isShown;
    },

    suit,

    buildForAll(build) {
      const isWaters = (material: Material) => made.some((ours) => ours === material);
      const fromAbove = {
        isEyeUnderWater: false,
        wind: 0,
        showsDebugColours: false,
        hasNight: true,
        hasWake: true,
      };
      for (const seen of [
        { ...fromAbove, isEyeUnderWater: true },
        { ...fromAbove, wind: 1 },
        { ...fromAbove, wind: 1, hasNight: false, hasWake: false },
        { ...fromAbove, wind: waterConfig.highWindFrom },
        { ...fromAbove, wind: waterConfig.highWindFrom, hasNight: false, hasWake: false },
        fromAbove,
      ]) {
        suit(seen);
        build(isWaters);
      }
    },

    create(sheet) {
      const isWaveMeshNear = sheet === 'wave mesh near the eye';
      const isWaveMesh = isWaveMeshNear || sheet === 'wave mesh';
      const isBand = sheet === 'lagoon shore band';
      const isBreaker = sheet === 'breaker';
      const isLagoon = isBand || sheet === 'lagoon';
      // (A sheet that lies on another, or close along the sand, is drawn a little towards the eye.)
      const isDrawnTowardsEye = sheet !== 'far sea' && sheet !== 'lagoon';
      const isMovedByWaves = sheet !== 'far sea';
      const material = new ShaderMaterial({
        uniforms: { ...uniforms },
        // (Each sheet is compiled with only what it can show: water.frag.glsl says what these switch on.)
        defines: {
          ...defines,
          ...met,
          IS_FLAT_SHEET: isMovedByWaves ? '0.0' : '1.0',
          IS_SHORE_BAND: isBand ? '1.0' : '0.0',
          // (the ground's height read from its picture, where the graphics card could draw one)
          ...(uniforms.uFloorHeight.value === null ? {} : { WATER_FLOOR_FROM_PICTURE: '' }),
          ...(uniforms.uGentleFloor.value === null ? {} : { WATER_HAS_GENTLE_FLOOR: '' }),
          WATER_SHORE_FROM_PICTURE: '',
          ...(dependencies.isPictureSoftened ? { WATER_PICTURE_HAS_SOFTER_COPIES: '' } : {}),
          UNDER_WATER_PICTURE_SHARE: glslFloat(seaConfig.underWaterPicture.shareOfScreen),
          ...(isWaveMesh || isBreaker ? { WATER_STANDS_STEEP: '' } : {}),
          ...((isWaveMesh || isBreaker) && dependencies.isFoamKept ? { WATER_KEEPS_FOAM: '' } : {}),
          ...(isBreaker ? { WATER_IS_BREAKER: '' } : {}),
          ...(isBreaker && uniforms.uCrestState.value !== null
            ? { CREST_STATE_FROM_PICTURE: '' }
            : {}),
          ...(isLagoon ? { WATER_IS_LAGOON: '' } : {}),
          ...(isBand ? { WATER_IS_DRAWN_OVER_LAND: '' } : {}),
          ...(isWaveMesh && !isWaveMeshNear ? { WATER_LEAVES_STRIP_BY_DOT: '' } : {}),
        },
        // (Solid: what shows through it is in its own colour, from the picture of what is under the sea.)
        extensions: { derivatives: true },
        fog: false,
        side: DoubleSide,
        polygonOffset: isDrawnTowardsEye,
        // (Where waves stand, by so much and no more. By its slope as well, the back of a wave seen edge on, which is all slope,
        // came before the white water in front of it: a ruled line, one dot high, along every crest.)
        polygonOffsetFactor: isWaveMesh || isBreaker ? 0 : -1,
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
