import { RepeatWrapping, type DataTexture } from 'three';
import { FULL_TURN, lengthOfSides, wrap } from '../core/maths';
import { halfFloatPicture } from '../shaders/half-float-pictures';
import { breakerConfig, type CrestsOfBreak } from './breaker-config';
import {
  directionOfRay,
  followAlongRay,
  howWellFollowed,
  stepsAlongRay,
  type BreakLineFromCentre,
} from './crest-rays';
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
//
// Below that is the same again for the line on which what is left of the waves breaks on the sand
// (`seaConfig.shoreBreak`). There the alpha says how well the crest can be followed, 0 to 1; the
// reef's is in the sea floor's picture.

export interface CrestPicture {
  readonly texture: DataTexture;
  /**
   * The program's reading of the picture, as the breaker's mesh reads it: how far outside the line
   * its waves break on the main swell's crest lies in a direction, at a time on the waves' clock.
   * Metres, negative once the crest is inside the line; undefined where no crest can be found.
   */
  crestOutsideLine: (direction: number, time: number) => number | undefined;
  /** How well the crest that breaks on the sand can be followed in a direction, 0 to 1. */
  shoreCrestFollowed: (direction: number) => number;
}

/** How far from the atoll's centre the lines the waves break on lie, in a direction. */
export type BreakLines = Readonly<
  Record<keyof typeof breakerConfig.crestPicture.breaks, BreakLineFromCentre>
>;

const { directions, lookedForEvery, breaks } = breakerConfig.crestPicture;
const { period } = seaConfig.swells[0];
const CHANNELS = 4;
// The swell's heading is its arrival's steepest way up, measured between points this far apart.
const HEADING_MEASURED_OVER = 2;

/**
 * Where the reef's part of the picture begins and ends down it, and then the shore's, as shares of its height:
 * from the middle of the first row of dots to the middle of the last, so that neither is read into the other.
 */
export function crestBands(): [number, number, number, number] {
  const { reef, shore } = breaks;
  const rows = reef.moments + shore.moments;
  return [
    0.5 / rows,
    (reef.moments - 0.5) / rows,
    (reef.moments + 0.5) / rows,
    (rows - 0.5) / rows,
  ];
}

/** One line's part of the picture, and when the swell crosses that line in each of its directions. */
function crestsAbout(
  { mainArrivalAt: arrivalAt }: SeaFloorPictures,
  breakLineFromCentre: BreakLineFromCentre,
  crests: CrestsOfBreak,
): { values: Float32Array; arrivalsAtLine: Float32Array } {
  const { moments, secondsBefore, secondsAfter, lookedFor } = crests;
  const steps = stepsAlongRay(crests);
  const values = new Float32Array(directions * moments * CHANNELS);
  const sinceLine = new Float32Array(steps + 1);
  const arrivalsAtLine = new Float32Array(directions);

  for (let column = 0; column < directions; column++) {
    const direction = directionOfRay(column);
    const outX = Math.cos(direction);
    const outZ = Math.sin(direction);
    const line = breakLineFromCentre(direction);
    arrivalsAtLine[column] = arrivalAt(outX * line, outZ * line);

    const hasOneCrest = followAlongRay(arrivalAt, direction, line, crests, sinceLine);
    let step = 0;
    for (let row = 0; row < moments; row++) {
      const moment = -secondsBefore + (row / (moments - 1)) * (secondsBefore + secondsAfter);
      while (step < steps - 1 && sinceLine[step + 1] < moment) step++;
      const within = sinceLine[step] <= moment && moment <= sinceLine[step + 1];
      const stride = sinceLine[step + 1] - sinceLine[step];
      const part = within && stride > 1e-6 ? (moment - sinceLine[step]) / stride : 0;
      const outsideLine = lookedFor.from - (step + part) * lookedForEvery;

      const x = outX * (line + outsideLine);
      const z = outZ * (line + outsideLine);
      const half = HEADING_MEASURED_OVER / 2;
      const upX = arrivalAt(x + half, z) - arrivalAt(x - half, z);
      const upZ = arrivalAt(x, z + half) - arrivalAt(x, z - half);
      const steepness = lengthOfSides(upX, upZ);

      const dot = (row * directions + column) * CHANNELS;
      values[dot] = outsideLine;
      // (where the picture cannot tell, the swell is taken to head straight in)
      values[dot + 1] = steepness > 1e-9 ? upX / steepness : -outX;
      values[dot + 2] = steepness > 1e-9 ? upZ / steepness : -outZ;
      values[dot + 3] = within && hasOneCrest ? 1 : 0;
    }
  }
  return { values, arrivalsAtLine };
}

export function createCrestPicture(
  seaFloor: SeaFloorPictures,
  breakLines: BreakLines,
): CrestPicture {
  const { moments, secondsBefore, secondsAfter } = breaks.reef;
  const { values: onReef, arrivalsAtLine } = crestsAbout(seaFloor, breakLines.reef, breaks.reef);
  const { values: onShore } = crestsAbout(seaFloor, breakLines.shore, breaks.shore);
  const followedOnShore = howWellFollowed(seaFloor.mainArrivalAt, breakLines.shore, breaks.shore);
  for (let dot = 0; dot < onShore.length / CHANNELS; dot++) {
    onShore[dot * CHANNELS + 3] *= followedOnShore[dot % directions];
  }
  const values = new Float32Array(onReef.length + onShore.length);
  values.set(onReef);
  values.set(onShore, onReef.length);

  // (of the reef's part the program goes on reading how far outside the line the crest lies)
  const outsideLineOnReef = new Float32Array(directions * breaks.reef.moments);
  for (let dot = 0; dot < outsideLineOnReef.length; dot++) {
    const hasOneCrest = onReef[dot * CHANNELS + 3] > 0.5;
    outsideLineOnReef[dot] = hasOneCrest ? onReef[dot * CHANNELS] : NaN;
  }

  const rows = values.length / CHANNELS / directions;
  // (round the atoll it joins up with itself)
  const texture = halfFloatPicture(values, directions, rows, RepeatWrapping);
  const columnOf = (direction: number) =>
    wrap(Math.floor((direction / FULL_TURN + 0.5) * directions), directions);
  return {
    texture,
    shoreCrestFollowed: (direction) => followedOnShore[columnOf(direction)],
    crestOutsideLine(direction, time) {
      // The dot for this direction and for the crest nearest the line now (breaker.vert.glsl).
      const column = columnOf(direction);
      const sinceCrossing = wrap(time - arrivalsAtLine[column] + period / 2, period) - period / 2;
      const row = Math.round(
        ((sinceCrossing + secondsBefore) / (secondsBefore + secondsAfter)) * (moments - 1),
      );
      if (row < 0 || row >= moments) return undefined;
      const outsideLine = outsideLineOnReef[row * directions + column];
      return Number.isNaN(outsideLine) ? undefined : outsideLine;
    },
  };
}
