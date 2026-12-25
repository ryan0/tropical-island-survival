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
  chopIsOpen,
  chopStandsAt,
  comesRoundTo,
  crestHalfLength,
  crestSinceBreaking,
  crumblesLate,
  depthWhiteFeels,
  edgeBetweenSheets,
  frontLengthOf,
  highestCarried,
  offBeachWhereDeep,
  lipFallSeconds,
  metresInLagoon,
  offBeachInLagoon,
  fallsClear,
  heavinessOf,
  surfSimilarity,
  reachOfWave,
  runUpOf,
  secondsSinceCrest,
  shoaledHeight,
  shoalingSeconds,
  shoreBreakerHeight,
  shoreBreakingDepth,
  shoreBreaksLate,
  reefsWhiteLeft,
  shoreStageOf,
  shoreWaveHeight,
  shoreWaveIsWhite,
  sinceShoreBreaking,
  sinceCrossing,
  sizeOfWave,
  stageOf,
  steepeningAt,
  suckedDown,
  swellSpeed,
  troughUnder,
  usualSizeOfWave,
  waveShape,
  whiteRunsOn,
  whiteWaterAt,
  whiteWaterHeight,
} from 'virtual:wave-timing';
import { clamp, lengthOfSides, mix, smoothstep } from '../core/maths';
import type { IslandShape } from '../world/island-shape';
import { seaConfig, type Swell } from './sea-config';
import type { Chop } from './chop';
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
  /**
   * Whether any water is breaking at (x, z) at `time`, for a fraction of heightAt's work: most
   * spots of the sea have no wave's front near them. Where it is, the lips, the bore and the
   * height of the breaking wave in `spot` are what heightAt would find; the rest of `spot` is
   * not renewed.
   */
  breaksAt: (x: number, z: number, time: number) => boolean;
  /** Renewed by every call of heightAt, and in part by breaksAt. */
  readonly spot: WaveSpot;
}

const { swells, level } = seaConfig;
// The swell fades out over the last of the wave mesh (waves.glsl's swellReaching).
const meshEnds = waterConfig.waveMesh.rows.outerEdge;
const meshFadesFrom = meshEnds - waterConfig.waveMesh.rows.swellFadesOver;
const CHANNELS = 4;

// Where the crests of the two swells cross they stand up higher (waves.glsl).
const CROSSING_STANDS = 0.3;
const SWASH_LIFTS = 0.2;
const SWASH_LIFTS_WITHIN = 7;

// For breaksAt: no wave's own peaks make it more than this much bigger than its swell is here
// (timing.glsl's sizeAlongCrest), and none on the beach stands higher than this (its shore break).
const BIGGEST_OF_A_SWELL = 1.31;
const HIGHEST_ON_THE_BEACH = 0.95;
// A stage of its breaking before which a wave neither throws a lip nor has any white on it.
const NOTHING_BREAKS_BEFORE_STAGE = 0.2;

export function createWaveModel(
  island: IslandShape,
  seaFloor: SeaFloorPictures,
  /** How big each swell is now, as a share of its usual size: read at every call (sea-state.ts). */
  swellStrengths: { readonly x: number; readonly y: number },
  chop: Chop,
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
    /** The depth that white water feels: partly the shallower water it has just come from. */
    depthForWhite: 0,
    /** How well the breaker's mesh can follow the main swell's crest here, 0 to 1. */
    followed: 0,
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

  // One swell's wave at the spot, as far as it has been worked out.
  const wave = {
    sinceCrest: 0,
    fromCrest: 0,
    wavelength: 0,
    breakingDepth: 0,
    breakerHeight: 0,
    brokeAgo: 0,
    crestStage: 0,
    broken: 0,
    height: 0,
    halfLength: 0,
    frontLength: 0,
    steepened: 0,
    whiteWater: 0,
  };

  /** Where the swell's nearest crest is from the spot. `turns` is the swell's crests gone by there. */
  function findCrest(swell: Swell, turns: number): void {
    wave.sinceCrest = secondsSinceCrest(turns, swell.period, site.th, swell.variety);
    wave.fromCrest = wave.sinceCrest * site.speed;
    wave.wavelength = swell.period * site.speed;
  }

  /** How big that wave is and how far on in its breaking. `fullSize` is the swell's size here before sets. */
  function findStage(swell: Swell, turns: number, fullSize: number): number {
    const { th, since0, since1, since2, since3 } = site;
    const waveSize = sizeOfWave(fullSize, th, turns, swell.variety);
    wave.breakingDepth = breakingDepthOf(waveSize);
    wave.breakerHeight = breakerHeightOf(wave.breakingDepth);
    wave.brokeAgo =
      crestSinceBreaking(
        sinceCrossing(since0, since1, since2, since3, wave.breakingDepth),
        wave.sinceCrest,
      ) - crumblesLate(th, Math.floor(turns), swell.canPlunge);
    wave.crestStage = stageOf(wave.brokeAgo, lipFallSeconds(wave.breakerHeight));
    wave.broken = brokenAt(wave.crestStage);
    return waveSize;
  }

  /** How high the wave stands there, how much of it is white, and how long its front is. */
  function findFront(swell: Swell, turns: number, waveSize: number): void {
    const { th, depth, depthForWhite, speed, depthAtBeach, gate } = site;
    const { sinceCrest, breakerHeight, brokeAgo, crestStage, broken } = wave;
    const runsInHigh = whiteWaterHeight(breakerHeight, brokeAgo);
    const shoreBreaker = shoreBreakerHeight(runsInHigh, swell.canPlunge);
    const whiteHeight = shoreWaveHeight(runsInHigh, shoreBreaker, depthAtBeach);
    wave.height = mix(shoaledHeight(waveSize, depth, breakerHeight), whiteHeight, broken) * gate;
    const shoreBrokeAgo =
      crestSinceBreaking(
        sinceShoreBreaking(shoreBreakingDepth(shoreBreaker), depthAtBeach, speed),
        sinceCrest,
      ) - shoreBreaksLate(th, Math.floor(turns), swell.canPlunge);
    const shoreStage = shoreStageOf(shoreBrokeAgo, lipFallSeconds(shoreBreaker));
    wave.whiteWater = Math.max(
      whiteWaterAt(broken, runsInHigh * gate, Math.min(depthForWhite, depthAtBeach)) *
        reefsWhiteLeft(shoreStage, swell.canPlunge),
      broken * shoreWaveIsWhite(shoreStage, swell.canPlunge),
    );
    wave.halfLength = crestHalfLength(wave.height, depth, wave.wavelength);
    wave.steepened = mix(steepeningAt(crestStage), steepeningAt(shoreStage), broken);
    wave.frontLength = frontLengthOf(wave.halfLength, wave.height, wave.steepened, wave.whiteWater);
  }

  // What the spray wants to know goes into `spot`: where a lip is in the air, ahead of the crest;
  // where it has landed; and the front of white water.
  function findBreaking(swell: Swell, turns: number): void {
    const { th, followed, gate, since0, since1, since2, since3 } = site;
    const { fromCrest, height, breakingDepth, breakerHeight, crestStage, frontLength } = wave;
    const bigEnough = smoothstep(0.05, 0.3, height);
    const lipInTheAir = smoothstep(0.2, 0.8, crestStage) * (1 - smoothstep(1, 1.2, crestStage));
    const landed = smoothstep(0.9, 1.1, crestStage) * (1 - smoothstep(1.7, 2.5, crestStage));
    let fallingLip = 0;
    let landingLip = 0;
    if (lipInTheAir + landed > 0 && swell.canPlunge > 0) {
      const shoalsIn = shoalingSeconds(since0, since1, since2, since3, breakingDepth);
      const heaviness = heavinessOf(
        surfSimilarity(shoalsIn, breakingDepth, breakerHeight, swell.period),
        breakerHeight,
        th,
        Math.floor(turns),
        swell.variety,
      );
      const plunging = fallsClear(heaviness) * swell.canPlunge * followed * gate;
      const inHeights = fromCrest / Math.max(height, 0.2);
      const underTheLip = smoothstep(-1.1, -0.4, inHeights) * (1 - smoothstep(0.1, 0.4, inHeights));
      fallingLip = plunging * underTheLip * lipInTheAir * bigEnough;
      const fromLanding = (inHeights + 0.7) / 0.6;
      landingLip = plunging * landed * Math.exp(-fromLanding * fromLanding) * bigEnough;
    }
    const onItsFront =
      smoothstep(-2.4 * frontLength, -1.2 * frontLength, fromCrest) *
      (1 - smoothstep(0, 0.6 + height, fromCrest));
    const bore = wave.whiteWater * onItsFront * bigEnough;
    spot.fallingLip = Math.max(spot.fallingLip, fallingLip);
    spot.landingLip = Math.max(spot.landingLip, landingLip);
    spot.bore = Math.max(spot.bore, bore);
    spot.breakerHeight = Math.max(
      spot.breakerHeight,
      breakerHeight * Math.max(fallingLip, landingLip),
      height * bore,
    );
  }

  // Adds one swell's wave to the surface height `surface` and returns the sum; what it finds of
  // breaking goes into `spot`. (waves.glsl's waveOfTrain, without the foam.)
  function addSwell(
    surface: number,
    swell: Swell,
    index: number,
    turns: number,
    fullSize: number,
  ): number {
    findCrest(swell, turns);
    findFront(swell, turns, findStage(swell, turns, fullSize));
    findBreaking(swell, turns);

    const { depth, depthAtBeach, gate, since0, since1, since2, since3 } = site;
    const { fromCrest, wavelength, height, halfLength, frontLength, steepened, whiteWater } = wave;
    const usualSize = usualSizeOfWave(fullSize, turns, swell.variety);
    const usualBreakingDepth = breakingDepthOf(usualSize);
    const usualBreakerHeight = breakerHeightOf(usualBreakingDepth);
    const usualBrokeAgo = sinceCrossing(since0, since1, since2, since3, usualBreakingDepth);
    const usualBroken = brokenAt(stageOf(usualBrokeAgo, lipFallSeconds(usualBreakerHeight)));
    const usualWhiteHeight = Math.min(
      whiteWaterHeight(usualBreakerHeight, usualBrokeAgo),
      highestCarried(depthAtBeach),
    );
    const usualHeight =
      mix(shoaledHeight(usualSize, depth, usualBreakerHeight), usualWhiteHeight, usualBroken) *
      gate;

    const backLength = backLengthOf(halfLength, height, steepened, whiteWater);
    const reaches = reachOfWave(turns);
    const stands = height * waveShape(fromCrest, frontLength, backLength) * reaches;
    standing[index] = stands;
    return (
      surface +
      stands -
      troughUnder(usualHeight, crestHalfLength(usualHeight, depth, wavelength), wavelength) -
      suckedDown(fromCrest, height, frontLength, steepened * (1 - whiteWater)) * reaches
    );
  }

  /** Whether the spot is too far before or behind the crest `findCrest` found for its wave to break on it, however big. */
  function isClearOfFront(biggest: number): boolean {
    const highest = Math.max(
      breakerHeightOf(breakingDepthOf(BIGGEST_OF_A_SWELL * biggest)),
      HIGHEST_ON_THE_BEACH,
    );
    if (wave.fromCrest > 0.6 + 2 * highest) return true;
    const longestFront = Math.max(wave.wavelength / 6, 0.12 + 0.42 * highest);
    return wave.fromCrest < -Math.max(2.4 * longestFront, 4 * highest);
  }

  /** What the spot is like for a wave, but for its depth and the swell's speed there, which are found first. `lookAt` has looked there. */
  function findSite(x: number, z: number, ground: number, offBeach: number): void {
    site.followed = read(floorValues, 3);
    site.depthAtBeach = clamp(-ground, 0.12, 6);
    site.gate = smoothstep(-1.5, 0.3, offBeach);
    site.since0 = read(breakValues, 0);
    site.since1 = read(breakValues, 1);
    site.since2 = read(breakValues, 2);
    site.since3 = read(breakValues, 3);
    const furtherOut = 1 + whiteRunsOn() / Math.max(lengthOfSides(x, z), 1e-3);
    lookAt(x * furtherOut, z * furtherOut);
    site.depthForWhite = depthWhiteFeels(site.depth, read(floorValues, 2));
  }

  /** The share of its open-sea size that a swell has at the spot, but for how much comes round to this side of the atoll. */
  function swellReaching(offBeach: number, th: number): number {
    return (
      (1 - smoothstep(meshFadesFrom, meshEnds, island.alongReef(offBeach, th))) *
      island.openSeaAt(th, offBeach)
    );
  }

  function forgetBreaking(): void {
    spot.fallingLip = 0;
    spot.landingLip = 0;
    spot.bore = 0;
    spot.breakerHeight = 0;
  }

  const strengthOf = (index: number) => (index === 0 ? swellStrengths.x : swellStrengths.y);
  // Each swell's crests gone by at the spot.
  const turnsHere = [0, 0];

  return {
    spot,

    heightAt(x, z, time) {
      const th = Math.atan2(z, x);
      const shoreline = island.radius(th);
      forgetBreaking();
      const ground = island.shoreHeight(x, z);
      const offBeach = offBeachWhereDeep(-ground);
      // (No swell comes into the lagoon: its water has the wind's chop and nothing else.)
      const inLagoon = metresInLagoon(shoreline, lengthOfSides(x, z));
      if (inLagoon > 0) {
        spot.runUp = 0;
        spot.groundHeight = island.groundHeight(x, z);
        lookAt(x, z);
        const depth = read(floorValues, 2);
        const stands = chopStandsAt(depth, offBeachInLagoon(offBeach, inLagoon));
        return level + chop.heightInLagoon(x, z, time, stands, depth, inLagoon);
      }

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
      findSite(x, z, ground, offBeach);

      const swellStrength = swellReaching(offBeach, th);
      let surface = 0;
      let runUp = 0;
      let edge = 0;
      for (let i = 0; i < swells.length; i++) {
        const swell = swells[i];
        const [towardsX, towardsZ] = swell.towards;
        const fullSize =
          swell.size *
          strengthOf(i) *
          swellStrength *
          comesRoundTo(-(Math.cos(th) * towardsX + Math.sin(th) * towardsZ)) *
          alongShoreSwing(th, time, swell.variety);
        const arrival = (x * towardsX + z * towardsZ) / openSeaSpeed + (i === 0 ? delay0 : delay1);
        const arrivalAtWaterline =
          (waterlineX * towardsX + waterlineZ * towardsZ) / openSeaSpeed +
          (i === 0 ? delayAtWaterline0 : delayAtWaterline1);
        const turns = (time - arrival) / swell.period + 0.5;
        surface = addSwell(surface, swell, i, turns, fullSize);
        const fullReach = swell.runUp * fullSize;
        const turnsAtWaterline = (time - arrivalAtWaterline) / swell.period;
        runUp = Math.max(
          runUp,
          runUpOf(fullReach, th, turnsAtWaterline, swell.period, swell.variety),
        );
        edge += edgeBetweenSheets(fullReach, turnsAtWaterline, swell.period, swell.variety);
      }
      surface += CROSSING_STANDS * standing[0] * standing[1];
      surface += (SWASH_LIFTS * runUp + edge) * (1 - smoothstep(0, SWASH_LIFTS_WITHIN, offBeach));
      surface += chop.heightAt(
        x,
        z,
        time,
        chopStandsAt(site.depth, offBeach),
        chopIsOpen(island.alongReef(offBeach, th)),
        site.depth + surface,
      );
      spot.runUp = runUp;
      spot.groundHeight = ground;
      return surface;
    },

    breaksAt(x, z, time) {
      forgetBreaking();
      const th = Math.atan2(z, x);
      if (metresInLagoon(island.radius(th), lengthOfSides(x, z)) > 0) return false;
      lookAt(x, z);
      site.th = th;
      site.depth = read(floorValues, 2);
      site.speed = swellSpeed(site.depth);
      let isByAFront = false;
      for (let i = 0; i < swells.length; i++) {
        const swell = swells[i];
        const [towardsX, towardsZ] = swell.towards;
        const arrival = (x * towardsX + z * towardsZ) / openSeaSpeed + read(floorValues, i);
        const turns = (time - arrival) / swell.period + 0.5;
        findCrest(swell, turns);
        const isClear = isClearOfFront(swell.size * strengthOf(i));
        turnsHere[i] = isClear ? NaN : turns;
        isByAFront ||= !isClear;
      }
      if (!isByAFront) return false;

      const ground = island.shoreHeight(x, z);
      const offBeach = offBeachWhereDeep(-ground);
      findSite(x, z, ground, offBeach);
      const swellStrength = swellReaching(offBeach, th);
      for (let i = 0; i < swells.length; i++) {
        const turns = turnsHere[i];
        if (Number.isNaN(turns)) continue;
        const swell = swells[i];
        const [towardsX, towardsZ] = swell.towards;
        const fullSize =
          swell.size *
          strengthOf(i) *
          swellStrength *
          comesRoundTo(-(Math.cos(th) * towardsX + Math.sin(th) * towardsZ)) *
          alongShoreSwing(th, time, swell.variety);
        findCrest(swell, turns);
        const waveSize = findStage(swell, turns, fullSize);
        if (wave.crestStage <= NOTHING_BREAKS_BEFORE_STAGE) continue;
        findFront(swell, turns, waveSize);
        findBreaking(swell, turns);
      }
      return spot.fallingLip > 0 || spot.landingLip > 0 || spot.bore > 0;
    },
  };
}
