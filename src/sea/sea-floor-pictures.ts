import type { DataTexture } from 'three';
import { swellSpeed } from 'virtual:wave-timing';
import { FULL_TURN, wrap } from '../core/maths';
import { halfFloatPicture, roundToHalfFloats } from '../shaders/half-float-pictures';
import type { GroundHeight } from '../world/landmarks';
import { breakerConfig } from './breaker-config';
import { howWellFollowed, type ArrivalAt } from './crest-rays';
import { seaConfig } from './sea-config';
import {
  averageOver,
  forEachDot,
  METRES_A_DOT,
  readBetweenDots,
  size,
  span,
} from './sea-floor-dots';
import { arrivalTimes } from './swell-arrival';
import { timesSinceCrossing } from './swell-crossings';

// The sea floor as the waves know it. The waves have no formula of their own for where the water
// shallows: they read it from two pictures made here, once, from the ground itself. Whatever the
// ground becomes, the waves follow.
//
// The floor picture holds the depth, and for each swell how long it takes to arrive
// (swell-arrival.ts). A crest lies wherever the arrival time and the clock agree.
//
// The breaks picture (swell-crossings.ts) holds, for four depths, how many seconds ago the main swell first crossed
// water that shallow on its way to each spot: negative while that is still ahead of it. A wave
// breaks where the water is about as shallow as the wave is high, so this is the clock its
// breaking runs by, and it differs along a crest wherever the floor does.
//
// The shaders read the pictures as textures; the program reads the same numbers.

const { smoothedOver, longestKept } = seaConfig.floorPicture;
const CHANNELS = 4;

export interface SeaFloorPictures {
  /** Metres across, centred on the atoll; and dots across. */
  readonly span: number;
  readonly size: number;
  /** Each dot: the delay of swell 0, the delay of swell 1, the depth, how well swell 0's crest is followed (0 to 1). */
  readonly floor: DataTexture;
  /** Each dot: seconds since the main swell first crossed each of the four break depths. */
  readonly breaks: DataTexture;
  /** The pictures' numbers for the program, exactly as the textures hold them. */
  readonly floorValues: Float32Array;
  readonly breakValues: Float32Array;
  /** When the main swell reaches a spot, in seconds: the crest picture is made from it. */
  readonly mainArrivalAt: ArrivalAt;
  /** How well the breaker's mesh can follow that swell's crest in a direction, 0 to 1 (crest-rays.ts). */
  readonly crestFollowed: (direction: number) => number;
  /** Metres a second in the open sea: a swell's delay is how far behind this it has fallen. */
  readonly openSeaSpeed: number;
  /** How long the pictures took to make, for the debug panel. */
  readonly madeInMilliseconds: number;
}

/** The depth of the sea floor at each dot, positive down, averaged over its neighbours. */
function depthOfTheFloor(groundHeight: GroundHeight): Float32Array {
  const depth = new Float32Array(size * size);
  forEachDot((at, x, z) => {
    depth[at] = -groundHeight(x, z);
  });
  averageOver(depth, smoothedOver);
  return depth;
}

/**
 * @param breakLineFromCentre How far from the atoll's centre the line the swell's waves break on lies, in a direction.
 */
export function createSeaFloorPictures(
  groundHeight: GroundHeight,
  breakLineFromCentre: (direction: number) => number,
): SeaFloorPictures {
  const startedAt = performance.now();
  const depth = depthOfTheFloor(groundHeight);
  // The open sea is as deep as the picture's upstream edge.
  const [mainSwell, secondSwell] = seaConfig.swells;
  const edge = span / 2 - METRES_A_DOT;
  const openSeaSpeed = swellSpeed(
    -groundHeight(-mainSwell.towards[0] * edge, -mainSwell.towards[1] * edge),
  );

  const mainArrival = arrivalTimes(depth, mainSwell, openSeaSpeed, breakLineFromCentre);
  const secondArrival = arrivalTimes(depth, secondSwell, openSeaSpeed, breakLineFromCentre);
  const breakValues = timesSinceCrossing(depth, mainArrival);
  const mainArrivalAt = readBetweenDots(mainArrival);
  const followed = howWellFollowed(
    mainArrivalAt,
    breakLineFromCentre,
    breakerConfig.crestPicture.breaks.reef,
  );
  const crestFollowed = (direction: number) =>
    followed[wrap(Math.floor((direction / FULL_TURN + 0.5) * followed.length), followed.length)];

  // A swell's delay is how far it has fallen behind a swell crossing open sea: a small number,
  // which a half float holds finely, where the arrival time itself is a large one.
  const floorValues = new Float32Array(size * size * CHANNELS);
  forEachDot((at, x, z) => {
    const delay = (arrival: Float32Array, [towardsX, towardsZ]: readonly [number, number]) =>
      Math.min(arrival[at] - (x * towardsX + z * towardsZ) / openSeaSpeed, 4 * longestKept);
    floorValues[at * CHANNELS] = delay(mainArrival, mainSwell.towards);
    floorValues[at * CHANNELS + 1] = delay(secondArrival, secondSwell.towards);
    floorValues[at * CHANNELS + 2] = depth[at];
    floorValues[at * CHANNELS + 3] = crestFollowed(Math.atan2(z, x));
  });

  // (the program reads the numbers that the shaders do)
  roundToHalfFloats(floorValues);
  roundToHalfFloats(breakValues);
  return {
    span,
    size,
    floor: halfFloatPicture(floorValues, size, size),
    breaks: halfFloatPicture(breakValues, size, size),
    floorValues,
    breakValues,
    mainArrivalAt,
    crestFollowed,
    openSeaSpeed,
    madeInMilliseconds: performance.now() - startedAt,
  };
}
