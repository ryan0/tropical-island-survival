// The program's copy of the wave model in waves.glsl, for everything that must know where the
// water is and is not a shader: swimming, spray, footprints washed away, the boat.
//
// It reads the same two pictures of the sea floor as the shader (sea-floor-pictures.ts), and all
// that the two do with sizes, timing and shape is written once, in wave-timing/, which both use.
// How those functions are put together is written again here, name for name, so that the two can
// be read side by side; a test draws the shader's wave heights and compares them with these.
//
// A falling lip overhangs, and only the breaker's own mesh draws it (breaker.ts): a spot has one
// height here, that of the wave without its lip. It also gathers what the spray needs to know of
// a breaking wave.
//
// Distances are metres, times seconds, angles radians.

import {
  alongShoreSwing,
  backLengthOf,
  breakerHeightOf,
  breakingDepthOf,
  brokenAt,
  crestHalfLength,
  crestSinceBreaking,
  crumblesLate,
  frontLengthOf,
  highestCarried,
  lipFallSeconds,
  plungingFor,
  reachOfWave,
  runUpOf,
  secondsSinceCrest,
  shoaledHeight,
  shoalingSeconds,
  shoreBreakAt,
  sinceCrossing,
  sizeOfWave,
  stageOf,
  steepeningAt,
  suckedDown,
  swellSpeed,
  troughUnder,
  usualSizeOfWave,
  waveShape,
  whiteWaterAt,
  whiteWaterHeight,
} from 'virtual:wave-timing';
import { clamp, FULL_TURN, mix, smoothstep } from '../core/maths';
import type { IslandShape } from '../world/island-shape';
import { seaConfig, type Swell } from './sea-config';
import type { SeaFloorPictures } from './sea-floor-pictures';
import { waterConfig } from './water-config';

/** What the wave model found at the spot it was last asked about. */
export interface WaveSpot {
  /**
   * The ground's height there: where the waves run, the beach as they feel it (shore.glsl);
   * further in, the real ground.
   */
  groundHeight: number;
  /** How high the swash is running up the beach. */
  runUp: number;
  /** 0 to 1: a lip is falling here. */
  fallingLip: number;
  /** 0 to 1: a lip is landing here. */
  landingLip: number;
  /** 0 to 1: a broken wave's front. */
  bore: number;
  /** Height of the breaking wave. */
  breakerHeight: number;
}

export interface WaveModel {
  /**
   * The height of the water's surface that the shader will draw at (x, z) at `time`; it renews
   * `spot` too.
   */
  heightAt: (x: number, z: number, time: number) => number;
  /** Renewed by every call of heightAt. */
  readonly spot: WaveSpot;
}

const { swells, level } = seaConfig;
const HALF_TURN = FULL_TURN / 2;
// The swell fades out over the last of the wave mesh (waves.glsl's swellReaching).
const meshEnds = waterConfig.waveMesh.rows.outerEdge;
const meshFadesFrom = meshEnds - waterConfig.waveMesh.rows.swellFadesOver;
const CHANNELS = 4;

// The wave mesh starts this far up the ocean beach. Inside it lie the land and the lagoon, whose
// water is still: the far sea draws it.
const WAVE_MESH_STARTS_UP_THE_BEACH = 9;

// shore.glsl's beach: s metres off it the sea is 5((1 + s / 55)² - 1) deep. The model reads the
// curve backwards, from the depth to how far off the beach a point is.
const BEACH_CURVE_LENGTH = 55;
const BEACH_CURVE_DEPTH = 5;

/** GLSL's mod: the remainder that takes the sign of `y`. */
function mod(x: number, y: number): number {
  return x - y * Math.floor(x / y);
}

/** The directions the breaker's own mesh can follow a crest in (crest-picture.ts). */
export interface BreakerArc {
  readonly middle: number;
  readonly halfWidth: number;
}

// Where the crests of the two swells cross they stand up higher (waves.glsl).
const CROSSING_STANDS = 0.3;

export function createWaveModel(
  island: IslandShape,
  seaFloor: SeaFloorPictures,
  breakerArc: BreakerArc,
  /** How big each swell is now, as a share of its usual size: read at every call (sea-state.ts). */
  swellStrengths: { readonly x: number; readonly y: number },
): WaveModel {
  const spot: WaveSpot = {
    groundHeight: 0,
    runUp: 0,
    fallingLip: 0,
    landingLip: 0,
    bore: 0,
    breakerHeight: 0,
  };

  // What every swell meets at the spot. It is kept here, as are the crest heights, so that the
  // many calls a frame allocate nothing.
  const site = {
    th: 0,
    /** The sea floor's depth. */
    depth: 0,
    /** Metres a second: how fast the swell travels here. */
    speed: 0,
    /** The depth on the beach, as the swash feels it. */
    depthAtBeach: 0,
    /** 1 in the water, fading to 0 up the beach. */
    gate: 0,
    /** The breaks picture here: seconds since the swell crossed each of its four depths. */
    since0: 0,
    since1: 0,
    since2: 0,
    since3: 0,
  };
  // How high each swell's wave stands over its trough here.
  const standing = [0, 0];

  // Reading a picture between its dots, as a texture is read: the four dots round the point,
  // each weighed by how near it is. `lookAt` finds them; `read` weighs one of the picture's numbers.
  const { size, span, floorValues, breakValues, openSeaSpeed } = seaFloor;
  const corners = [0, 0, 0, 0];
  const weights = [0, 0, 0, 0];
  function lookAt(x: number, z: number): void {
    const column = (x / span + 0.5) * size - 0.5;
    const row = (z / span + 0.5) * size - 0.5;
    const column0 = Math.floor(column);
    const row0 = Math.floor(row);
    const alongRow = column - column0;
    const alongColumn = row - row0;
    const left = clamp(column0, 0, size - 1);
    const right = clamp(column0 + 1, 0, size - 1);
    const near = clamp(row0, 0, size - 1) * size;
    const far = clamp(row0 + 1, 0, size - 1) * size;
    corners[0] = near + left;
    corners[1] = near + right;
    corners[2] = far + left;
    corners[3] = far + right;
    weights[0] = (1 - alongRow) * (1 - alongColumn);
    weights[1] = alongRow * (1 - alongColumn);
    weights[2] = (1 - alongRow) * alongColumn;
    weights[3] = alongRow * alongColumn;
  }
  function read(values: Float32Array, channel: number): number {
    return (
      values[corners[0] * CHANNELS + channel] * weights[0] +
      values[corners[1] * CHANNELS + channel] * weights[1] +
      values[corners[2] * CHANNELS + channel] * weights[2] +
      values[corners[3] * CHANNELS + channel] * weights[3]
    );
  }

  /** How far inside the breaker's arc a direction lies: 1 inside, 0 outside (waves.glsl's). */
  function inBreakerArc(th: number): number {
    const { middle, halfWidth } = breakerArc;
    const fromMiddle = Math.abs(mod(th - middle + HALF_TURN, FULL_TURN) - HALF_TURN);
    return 1 - smoothstep(halfWidth - 0.12, halfWidth - 0.04, fromMiddle);
  }

  // Adds one swell's wave to the surface height `surface` and returns the sum; what it finds of
  // breaking goes into `spot`. `turns` is the swell's crests gone by here, `fullSize` its size
  // here before sets. (waves.glsl's waveOfTrain, without the foam.)
  function addSwell(
    surface: number,
    swell: Swell,
    index: number,
    turns: number,
    fullSize: number,
  ): number {
    const { th, depth, speed, depthAtBeach, gate, since0, since1, since2, since3 } = site;
    const { variety, period } = swell;
    const waveSize = sizeOfWave(fullSize, th, turns, variety);
    const usualSize = usualSizeOfWave(fullSize, turns, variety);

    const sinceCrest = secondsSinceCrest(turns, period, th, variety);
    const fromCrest = sinceCrest * speed;
    const wavelength = period * speed;

    const breakingDepth = breakingDepthOf(waveSize);
    const breakerHeight = breakerHeightOf(breakingDepth);
    const brokeAgo =
      crestSinceBreaking(sinceCrossing(since0, since1, since2, since3, breakingDepth), sinceCrest) -
      crumblesLate(th, Math.floor(turns), swell.canPlunge);
    const crestStage = stageOf(brokeAgo, lipFallSeconds(breakerHeight));
    const steepening = steepeningAt(crestStage);
    const broken = brokenAt(crestStage);

    const shoreBreak = shoreBreakAt(depthAtBeach);
    const carried = highestCarried(depthAtBeach);
    const whiteHeight = Math.min(
      whiteWaterHeight(breakerHeight, brokeAgo) * (1 + 1.6 * shoreBreak),
      carried,
    );
    const height = mix(shoaledHeight(waveSize, depth, breakerHeight), whiteHeight, broken) * gate;
    const whiteWater = whiteWaterAt(broken, height, Math.min(depth, depthAtBeach));

    const usualBreakingDepth = breakingDepthOf(usualSize);
    const usualBreakerHeight = breakerHeightOf(usualBreakingDepth);
    const usualBrokeAgo = sinceCrossing(since0, since1, since2, since3, usualBreakingDepth);
    const usualBroken = brokenAt(stageOf(usualBrokeAgo, lipFallSeconds(usualBreakerHeight)));
    const usualWhiteHeight = Math.min(
      whiteWaterHeight(usualBreakerHeight, usualBrokeAgo) * (1 + 0.6 * shoreBreak),
      carried,
    );
    const usualHeight =
      mix(shoaledHeight(usualSize, depth, usualBreakerHeight), usualWhiteHeight, usualBroken) *
      gate;

    const halfLength = crestHalfLength(height, depth, wavelength);
    const steepened = Math.max(steepening * (1 - broken), shoreBreak);
    const frontLength = frontLengthOf(halfLength, height, steepened, whiteWater);
    const backLength = backLengthOf(halfLength, height, steepened, whiteWater);
    const reaches = reachOfWave(turns);
    const stands = height * waveShape(fromCrest, frontLength, backLength) * reaches;
    standing[index] = stands;

    // What the spray wants to know: where a lip is in the air, ahead of the crest; where it has
    // landed; and the front of white water.
    const plunging =
      plungingFor(shoalingSeconds(since0, since1, since2, since3, breakingDepth)) *
      swell.canPlunge *
      inBreakerArc(th) *
      gate;
    const bigEnough = smoothstep(0.05, 0.3, height);
    const inHeights = fromCrest / Math.max(height, 0.2);
    const underTheLip = smoothstep(-1.1, -0.4, inHeights) * (1 - smoothstep(0.1, 0.4, inHeights));
    const lipInTheAir = smoothstep(0.2, 0.8, crestStage) * (1 - smoothstep(1, 1.2, crestStage));
    const fallingLip = plunging * underTheLip * lipInTheAir * bigEnough;
    const landed = smoothstep(0.9, 1.1, crestStage) * (1 - smoothstep(1.7, 2.5, crestStage));
    const fromLanding = (inHeights + 0.7) / 0.6;
    const landingLip = plunging * landed * Math.exp(-fromLanding * fromLanding) * bigEnough;
    const onItsFront =
      smoothstep(-2.4 * frontLength, -1.2 * frontLength, fromCrest) *
      (1 - smoothstep(0, 0.6 + height, fromCrest));
    const bore = whiteWater * onItsFront * bigEnough;
    spot.fallingLip = Math.max(spot.fallingLip, fallingLip);
    spot.landingLip = Math.max(spot.landingLip, landingLip);
    spot.bore = Math.max(spot.bore, bore);
    spot.breakerHeight = Math.max(
      spot.breakerHeight,
      breakerHeight * Math.max(fallingLip, landingLip),
      height * bore,
    );

    return (
      surface +
      stands -
      troughUnder(usualHeight, crestHalfLength(usualHeight, depth, wavelength), wavelength) -
      suckedDown(fromCrest, height, frontLength, steepened * (1 - whiteWater)) * reaches
    );
  }

  return {
    spot,

    heightAt(x, z, time) {
      const th = Math.atan2(z, x);
      const shoreline = island.radius(th);
      spot.fallingLip = 0;
      spot.landingLip = 0;
      spot.bore = 0;
      spot.breakerHeight = 0;
      if (Math.hypot(x, z) < shoreline - WAVE_MESH_STARTS_UP_THE_BEACH) {
        spot.runUp = 0;
        spot.groundHeight = island.groundHeight(x, z);
        return level;
      }

      const ground = island.shoreHeight(x, z);
      const offBeach =
        BEACH_CURVE_LENGTH * (Math.sqrt(Math.max(1 - ground / BEACH_CURVE_DEPTH, 0.04)) - 1);

      // The sea floor at the waterline in this direction, which the swash goes by; then here.
      const waterlineX = Math.cos(th) * shoreline;
      const waterlineZ = Math.sin(th) * shoreline;
      lookAt(waterlineX, waterlineZ);
      const delayAtWaterline0 = read(floorValues, 0);
      const delayAtWaterline1 = read(floorValues, 1);
      lookAt(x, z);
      const delay0 = read(floorValues, 0);
      const delay1 = read(floorValues, 1);
      site.th = th;
      site.depth = read(floorValues, 2);
      site.speed = swellSpeed(site.depth);
      site.depthAtBeach = clamp(-ground, 0.12, 6);
      site.gate = smoothstep(-1.5, 0.3, offBeach);
      site.since0 = read(breakValues, 0);
      site.since1 = read(breakValues, 1);
      site.since2 = read(breakValues, 2);
      site.since3 = read(breakValues, 3);

      const swellStrength =
        (1 - smoothstep(meshFadesFrom, meshEnds, island.alongReef(offBeach, th))) *
        (0.68 + 0.32 * smoothstep(-0.4, 0.8, Math.sin(th))) *
        island.openSeaAt(th, offBeach);

      let surface = 0;
      let runUp = 0;
      for (let i = 0; i < swells.length; i++) {
        const swell = swells[i];
        const [towardsX, towardsZ] = swell.towards;
        const strength = i === 0 ? swellStrengths.x : swellStrengths.y;
        const fullSize =
          swell.size * strength * swellStrength * alongShoreSwing(th, time, swell.variety);
        const arrival = (x * towardsX + z * towardsZ) / openSeaSpeed + (i === 0 ? delay0 : delay1);
        const arrivalAtWaterline =
          (waterlineX * towardsX + waterlineZ * towardsZ) / openSeaSpeed +
          (i === 0 ? delayAtWaterline0 : delayAtWaterline1);
        const turns = (time - arrival) / swell.period + 0.5;
        surface = addSwell(surface, swell, i, turns, fullSize);
        runUp +=
          swell.runUp *
          runUpOf(
            fullSize,
            th,
            (time - arrivalAtWaterline) / swell.period,
            swell.period,
            swell.variety,
          );
      }
      surface += CROSSING_STANDS * standing[0] * standing[1];
      runUp *= 0.8;
      surface += 0.2 * runUp * (1 - smoothstep(0, 7, offBeach));

      // A sheet of water lies on the sand where the swash has run up.
      const film = clamp((runUp - ground) * 0.3, -0.2, 0.1);
      if (ground > -0.5 && ground + film > surface) surface = ground + film;
      spot.runUp = runUp;
      spot.groundHeight = ground;
      return surface;
    },
  };
}
