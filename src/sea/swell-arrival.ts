import { swellSpeed } from 'virtual:wave-timing';
import { lengthOfSides, smoothstep } from '../core/maths';
import { seaConfig, type Swell } from './sea-config';
import { averageOver, forEachDot, METRES_A_DOT, size, span } from './sea-floor-dots';

// When a swell reaches each spot of the sea. It travels at the speed the depth allows
// (wave-timing/timing.glsl), so its crests slow over the reef and bend round shallows.

const { crestsRounded, bays } = seaConfig.floorPicture;
/** An arrival time for a dot no swell has reached. */
export const UNREACHED = 1e6;
// The swell is left as it comes in, a plane wave, on the dots this far upstream of the centre:
// beyond the reef on every side.
const PLANE_WAVE_BEYOND = span * 0.43;
// The travel times are worked out by sweeping the picture from each corner in turn until they
// settle (the fast sweeping method); a dozen rounds is far more than it needs.
const MOST_ROUNDS = 12;
const SETTLED_WITHIN_SECONDS = 1e-3;

/**
 * How many seconds the bays of the reef's edge have made a swell late, so many metres outside the
 * line its waves break on, in this direction from the atoll's centre (`seaConfig.floorPicture.bays`).
 * `facing` is how squarely the reef there faces the swell: 1 head on, 0 where it runs along the reef,
 * and less in the lee.
 * It only ever grows on the way in, so that a crest has one place in every direction. (Slowed over
 * the bays instead, a swell came in twice there: once by itself, and once from the points beside.)
 */
function latenessInBays(outsideLine: number, direction: number, facing: number): number {
  const { secondsLate, outside, roundTheAtoll, uneven, turned, whereFacing } = bays;
  if (facing <= whereFacing[0] || outsideLine >= outside[0]) return 0;
  // (whole numbers of turns, so that it joins up round the atoll)
  const drawnOut = uneven * Math.sin(Math.round(roundTheAtoll / 3) * direction + turned[1]);
  const inTheBay = 0.5 + 0.5 * Math.sin(roundTheAtoll * direction + drawnOut + turned[0]);
  return (
    secondsLate *
    inTheBay *
    smoothstep(whereFacing[0], whereFacing[1], facing) *
    (1 - smoothstep(outside[1], outside[0], outsideLine))
  );
}

/**
 * Has each dot reached from the earliest of the dots round it, until nothing changes. `crossing` is the
 * seconds a swell takes to cross each dot; the dots marked in `isGiven` keep what they have.
 */
function settle(arrival: Float32Array, crossing: Float32Array, isGiven: Uint8Array): void {
  const last = size - 1;
  for (let round = 0; round < MOST_ROUNDS; round++) {
    let mostChanged = 0;
    for (let sweep = 0; sweep < 4; sweep++) {
      const rowStep = sweep < 2 ? 1 : -1;
      const columnStep = sweep % 2 === 0 ? 1 : -1;
      for (let r = 0; r < size; r++) {
        const row = rowStep > 0 ? r : last - r;
        for (let c = 0; c < size; c++) {
          const column = columnStep > 0 ? c : last - c;
          const at = row * size + column;
          if (isGiven[at] === 1) continue;

          // The earlier of the two neighbours each way: the swell comes from them.
          const alongRow = Math.min(
            column > 0 ? arrival[at - 1] : UNREACHED,
            column < last ? arrival[at + 1] : UNREACHED,
          );
          const alongColumn = Math.min(
            row > 0 ? arrival[at - size] : UNREACHED,
            row < last ? arrival[at + size] : UNREACHED,
          );
          const apart = Math.abs(alongRow - alongColumn);
          const time = crossing[at];
          const arrives =
            apart >= time
              ? Math.min(alongRow, alongColumn) + time
              : 0.5 * (alongRow + alongColumn + Math.sqrt(2 * time * time - apart * apart));
          if (arrives < arrival[at]) {
            mostChanged = Math.max(mostChanged, arrival[at] - arrives);
            arrival[at] = arrives;
          }
        }
      }
    }
    if (mostChanged < SETTLED_WITHIN_SECONDS) break;
  }
}

/**
 * When a swell reaches each dot, in seconds: 0 at the atoll's centre if the sea were open and deep
 * all the way.
 */
export function arrivalTimes(
  depth: Float32Array,
  { towards, period }: Swell,
  openSeaSpeed: number,
  breakLineFromCentre: (direction: number) => number,
): Float32Array {
  const arrival = new Float32Array(size * size).fill(UNREACHED);
  const isGiven = new Uint8Array(size * size);
  // Seconds to cross a dot.
  const crossing = new Float32Array(size * size);
  forEachDot((at, x, z) => {
    crossing[at] = METRES_A_DOT / swellSpeed(depth[at]);
    const along = x * towards[0] + z * towards[1];
    if (along < -PLANE_WAVE_BEYOND) {
      arrival[at] = along / openSeaSpeed;
      isGiven[at] = 1;
    }
  });
  settle(arrival, crossing, isGiven);

  forEachDot((at, x, z) => {
    const direction = Math.atan2(z, x);
    const fromCentre = lengthOfSides(x, z);
    const outsideLine = fromCentre - breakLineFromCentre(direction);
    const facing = -(x * towards[0] + z * towards[1]) / fromCentre;
    arrival[at] += latenessInBays(outsideLine, direction, facing);
  });

  // The swell comes to each dot by its quickest way, and where two ways meet, behind a shoal or in the lee of the
  // atoll, its crests have a corner. Water does not: a crest can bend only over a good share of its own length.
  const roundedOver = Math.round((crestsRounded.metresASecond * period) / METRES_A_DOT);
  for (let time = 0; time < crestsRounded.times; time++) averageOver(arrival, roundedOver);
  return arrival;
}
