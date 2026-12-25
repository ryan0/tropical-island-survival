import { glslFloat, glslVec2, glslVec4 } from '../shaders/defines';
import { skyConfig } from '../sky/sky-config';
import { reefConfig } from '../world/reef/reef-config';
import { breakerConfig } from './breaker-config';
import { breakerShapesConfig } from './breaker-shapes-config';
import { crestBands } from './crest-picture';
import { crestStateDefines } from './crest-state-picture';
import { foamPictureDefines } from './foam-picture';
import { GENTLE_FLOOR_SPAN } from './gentle-floor-picture';
import { seaConfig } from './sea-config';
import { waterConfig } from './water-config';
import wavesShader from './waves.glsl';

// The configs' numbers as the sea's shaders have them, written out as defines.

type Defines = Readonly<Record<string, string>>;

export interface SeaDefines {
  /** What the wave model needs (waves.glsl). */
  waves: Defines;
  /** The same with the numbers of the breaker's cross-sections, for a shader that includes breaker-front.glsl. */
  breaker: Defines;
  /** All that, and what the water's colouring needs (water.frag.glsl). */
  water: Defines;
}

export interface SeaDefinesDependencies {
  /** The side of the square the map of cloud shadows covers, in metres. */
  cloudShadeSpan: number;
  /** The way the wind blows, level and of unit length (x, z). */
  windDirection: readonly [number, number];
  /** The trains of the wind's chop (chop.ts). */
  chopDefines: Defines;
  /** Metres a second a swell makes in the open sea (sea-floor-pictures.ts). */
  openSeaSpeed: number;
}

// The speed the open sea's shaded swell lines travel at, in metres a second, as
// water-colour/swell-lines.glsl has it.
const OPEN_SEA_LINES_SPEED = 4.95;
// The channel of the floor picture that holds each swell's delay.
const DELAY_CHANNELS = ['x', 'y'];
// The floor's picture and its triangles disagree by so much at most (m).
const FLOORS_DISAGREE_BY = 0.15;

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
 * One MODELLED_SWELL_LINE(...) of water-colour/functions/swell-lines.glsl for each swell, added together: the swell as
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

/** One SWELL_LINE(...) of the same file for each family of the open sea's lines, added together. */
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

function wavesDefines({ chopDefines, openSeaSpeed }: SeaDefinesDependencies): Defines {
  const [mainSwell] = seaConfig.swells;
  const { rows } = waterConfig.waveMesh;
  const { reef, shore } = breakerConfig.crestPicture.breaks;
  return {
    ...chopDefines,
    SWELLS: swellsDefine(),
    MAIN_SWELL_TOWARDS: glslVec2(...mainSwell.towards),
    MAIN_SWELL_PERIOD: glslFloat(mainSwell.period),
    MAIN_SWELL_SIZE: glslFloat(mainSwell.size),
    MAIN_SWELL_VARIETY: glslFloat(mainSwell.variety),
    MAIN_SWELL_CAN_PLUNGE: glslFloat(mainSwell.canPlunge),
    BREAK_LINES_ALONG: glslVec2(seaConfig.reefBreak, seaConfig.shoreBreak),
    CREST_SECONDS_BEFORE: glslVec2(reef.secondsBefore, shore.secondsBefore),
    CREST_SECONDS_AFTER: glslVec2(reef.secondsAfter, shore.secondsAfter),
    CREST_BANDS: glslVec4(...crestBands()),
    SEA_PICTURE_SPAN: glslFloat(seaConfig.floorPicture.span),
    FLOOR_HEIGHT_SPAN: glslFloat(seaConfig.floorHeightPicture.span),
    SHORE_ROUND_FROM: glslFloat(seaConfig.shoreRoundPicture.radiusKeptFrom),
    WAVE_MESH_FADES_FROM: glslFloat(rows.outerEdge - rows.swellFadesOver),
    WAVE_MESH_ENDS: glslFloat(rows.outerEdge),
    OPEN_SEA_SPEED: glslFloat(openSeaSpeed),
  };
}

function breakerShapesDefines(): Defines {
  const { scale, path, timing, picture } = breakerShapesConfig;
  return {
    SHAPE_PLACES: glslFloat(picture.places),
    SHAPES_ON_SCALE: glslFloat(scale.length),
    SHAPE_FIRST_STAGE: glslFloat(picture.firstStage),
    SHAPE_LAST_STAGE: glslFloat(picture.lastStage),
    SHAPE_FACE_ENDS: glslFloat(path.faceEnds),
    SHAPE_UNDERSIDE_ENDS: glslFloat(path.undersideEnds),
    SHAPE_TIP_ENDS: glslFloat(path.tipEnds),
    SHAPE_BURST_FORMED_BY: glslFloat(timing.burstFormedBy),
    SHAPE_ROLLER_DOWN_BY: glslFloat(timing.rollerDownBy),
    SHAPE_LIP_FILLS_IN: glslFloat(timing.lipFillsIn),
  };
}

function colouringDefines({ openSeaSpeed, cloudShadeSpan }: SeaDefinesDependencies): Defines {
  const [mainSwell, secondSwell] = seaConfig.swells;
  const { clearOfTheSea, shareOfScreen } = seaConfig.underWaterPicture;
  const landNotInPictureAbove = Math.min(clearOfTheSea.withinOuterShore, clearOfTheSea.offshore);
  const band = waterConfig.lagoonShoreBand;
  return {
    MODELLED_SWELL: modelledSwellDefine(openSeaSpeed),
    WATER_SWELL: openSeaLinesDefine(),
    LONG_SWELL_SLOPE: glslFloat((seaConfig.longSwell * 0.7) / OPEN_SEA_LINES_SPEED),
    SWELL_0_TOWARDS: glslVec2(...mainSwell.towards),
    SWELL_1_TOWARDS: glslVec2(...secondSwell.towards),
    SWELL_0_PERIOD: glslFloat(mainSwell.period),
    SWELL_1_PERIOD: glslFloat(secondSwell.period),
    REEF_MAP_SPAN: glslFloat(reefConfig.mapSpan),
    WAKE_STEPS: String(seaConfig.wake.steps),
    GENTLE_FLOOR_SPAN: glslFloat(GENTLE_FLOOR_SPAN),
    GENTLE_FLOOR_FALLS: glslFloat(seaConfig.gentleFloorPicture.fallsNoFasterThan),
    RIPPLES_CLIMB: glslFloat(seaConfig.ripplesClimb),
    BILLOWS_STEEPEST: glslFloat(breakerConfig.billowsPicture.steepest),
    UNDER_WATER_PICTURE_SHARE: glslFloat(shareOfScreen),
    // (Land may be left out of the picture of what is under the sea from this height over the still sea: sea-reach.ts.)
    LAND_NOT_IN_PICTURE_ABOVE: glslFloat(landNotInPictureAbove - FLOORS_DISAGREE_BY),
    CLEARED_TO_OF_HORIZON: glslFloat(waterConfig.clearedToOfHorizon),
    CLOUD_SHADE_SPAN_M: glslFloat(cloudShadeSpan),
    WHITECAPS_FROM_WIND: glslFloat(waterConfig.whiteHorsesFromWind),
    USUAL_WIND: glslFloat(skyConfig.wind.usualBreeze),
    BAND_UP_BEACH: glslFloat(band.rows.first),
    BAND_SHOWN_WITHIN: glslFloat(band.shownWithin),
    ...foamPictureDefines,
  };
}

export function createSeaDefines(dependencies: SeaDefinesDependencies): SeaDefines {
  const [windX, windZ] = dependencies.windDirection;
  const waves = { WIND_BLOWS: glslVec2(windX, windZ), ...wavesDefines(dependencies) };
  const breaker = { ...waves, ...breakerShapesDefines(), ...crestStateDefines };
  return { waves, breaker, water: { ...breaker, ...colouringDefines(dependencies) } };
}

/** The wave model as the shader has it, ready to compile on its own: the tests compare it with the program's copy. */
export function waveShaderSource({ waves }: SeaDefines): string {
  const lines = Object.entries(waves).map(([name, value]) => `#define ${name} ${value}`);
  return `${lines.join('\n')}\n${wavesShader}`;
}
