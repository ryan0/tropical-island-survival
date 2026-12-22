import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';
import { FULL_TURN, wrap } from '../core/maths';
import { directionOfRay, followAlongRay, STEPS_ALONG_RAY } from './crest-rays';
import { seaConfig } from './sea-config';
import type { SeaFloorPictures } from './sea-floor-pictures';

// The crest picture: where the main swell's crest lies, for the breaker's own mesh, which has to
// keep to the crest as it travels. The sea floor's pictures say when the swell reaches each
// spot; this one says the opposite, where the swell has reached at each moment, so that a vertex
// shader can look it up and need not search (it may not loop: docs/DEVICE_NOTES.md).
//
// Across the picture are the directions round the atoll, from due west round through north,
// east and south and back to west. Down it are moments, counted from when the swell crosses the
// line its waves break on (`seaConfig.reefBreak` along the reef) in that direction. Each dot
// holds how far outside that line the crest then lies (red, metres: negative once it is inside),
// the way the swell is travelling there (green and blue, of unit length), and whether there is
// one answer at all (alpha, 1 or 0: crest-rays.ts).

export interface CrestPicture {
  readonly texture: DataTexture;
  /**
   * The program's reading of the picture, as the breaker's mesh reads it: how far outside the line
   * its waves break on the main swell's crest lies in a direction, at a time on the waves' clock.
   * Metres, negative once the crest is inside the line; undefined where no crest can be found.
   */
  crestOutsideLine: (direction: number, time: number) => number | undefined;
}

const { directions, moments, secondsBefore, secondsAfter } = seaConfig.crestPicture;
const { lookedForFrom, lookedForEvery } = seaConfig.crestPicture;
const { period } = seaConfig.swells[0];
const CHANNELS = 4;
// The swell's heading is its arrival's steepest way up, measured between points this far apart.
const HEADING_MEASURED_OVER = 2;

/**
 * @param breakLineFromCentre How far from the atoll's centre the line its waves break on lies, in a direction.
 */
export function createCrestPicture(
  seaFloor: SeaFloorPictures,
  breakLineFromCentre: (direction: number) => number,
): CrestPicture {
  const { mainArrivalAt: arrivalAt } = seaFloor;
  const values = new Float32Array(directions * moments * CHANNELS);
  const sinceLine = new Float32Array(STEPS_ALONG_RAY + 1);
  /** When the swell crosses the line its waves break on, in each of the picture's directions. */
  const arrivalsAtLine = new Float32Array(directions);

  for (let column = 0; column < directions; column++) {
    const direction = directionOfRay(column);
    const outX = Math.cos(direction);
    const outZ = Math.sin(direction);
    const line = breakLineFromCentre(direction);
    arrivalsAtLine[column] = arrivalAt(outX * line, outZ * line);

    const hasOneCrest = followAlongRay(arrivalAt, direction, line, sinceLine);
    let step = 0;
    for (let row = 0; row < moments; row++) {
      const moment = -secondsBefore + ((row + 0.5) / moments) * (secondsBefore + secondsAfter);
      while (step < STEPS_ALONG_RAY - 1 && sinceLine[step + 1] < moment) step++;
      const within = sinceLine[step] <= moment && moment <= sinceLine[step + 1];
      const stride = sinceLine[step + 1] - sinceLine[step];
      const part = within && stride > 1e-6 ? (moment - sinceLine[step]) / stride : 0;
      const outsideLine = lookedForFrom - (step + part) * lookedForEvery;

      const x = outX * (line + outsideLine);
      const z = outZ * (line + outsideLine);
      const half = HEADING_MEASURED_OVER / 2;
      const upX = arrivalAt(x + half, z) - arrivalAt(x - half, z);
      const upZ = arrivalAt(x, z + half) - arrivalAt(x, z - half);
      const steepness = Math.hypot(upX, upZ);

      const dot = (row * directions + column) * CHANNELS;
      values[dot] = outsideLine;
      // (where the picture cannot tell, the swell is taken to head straight in)
      values[dot + 1] = steepness > 1e-9 ? upX / steepness : -outX;
      values[dot + 2] = steepness > 1e-9 ? upZ / steepness : -outZ;
      values[dot + 3] = within && hasOneCrest ? 1 : 0;
    }
  }

  const halves = new Uint16Array(values.length);
  for (let i = 0; i < values.length; i++) halves[i] = DataUtils.toHalfFloat(values[i]);
  const texture = new DataTexture(halves, directions, moments, RGBAFormat, HalfFloatType);
  // (round the atoll it joins up with itself)
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    crestOutsideLine(direction, time) {
      // The dot for this direction and for the crest nearest the line now (breaker.vert.glsl).
      const column = wrap(Math.floor((direction / FULL_TURN + 0.5) * directions), directions);
      const sinceCrossing = wrap(time - arrivalsAtLine[column] + period / 2, period) - period / 2;
      const row = Math.floor(
        ((sinceCrossing + secondsBefore) / (secondsBefore + secondsAfter)) * moments,
      );
      if (row < 0 || row >= moments) return undefined;
      const dot = (row * directions + column) * CHANNELS;
      return values[dot + 3] > 0.5 ? values[dot] : undefined;
    },
  };
}
