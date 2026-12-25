import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
} from 'three';
import {
  breakDepth0,
  breakDepth1,
  breakDepth2,
  breakDepth3,
  swellSpeed,
} from 'virtual:wave-timing';
import { FULL_TURN, lengthOfSides, smoothstep, wrap } from '../core/maths';
import type { GroundHeight } from '../world/landmarks';
import { howWellFollowed, type ArrivalAt } from './crest-rays';
import { seaConfig, type Swell } from './sea-config';

// The sea floor as the waves know it. The waves have no formula of their own for where the water
// shallows: they read it from two pictures made here, once, from the ground itself. Whatever the
// ground becomes, the waves follow.
//
// The floor picture holds the depth, and for each swell how long it takes to arrive: a swell
// travels at the speed its depth allows (wave-timing/timing.glsl), so its crests slow over the
// reef and bend round shallows. A crest lies wherever the arrival time and the clock agree.
//
// The breaks picture holds, for four depths, how many seconds ago the main swell first crossed
// water that shallow on its way to each spot: negative while that is still ahead of it. A wave
// breaks where the water is about as shallow as the wave is high, so this is the clock its
// breaking runs by, and it differs along a crest wherever the floor does.
//
// The shaders read the pictures as textures; the program reads the same numbers.

const { span, size, smoothedOver, crestsRounded, crossingsEvened, longestKept, whiteSpreads } =
  seaConfig.floorPicture;
// A wave breaks where the water is about as shallow as the wave is high: small waves at the first
// of these depths, set waves at the last (wave-timing/timing.glsl, which reads between them).
const breakDepths = [breakDepth0(), breakDepth1(), breakDepth2(), breakDepth3()];
const CHANNELS = 4;
const METRES_A_DOT = span / size;
/** An arrival time for a dot no swell has reached yet. */
const UNREACHED = 1e6;
/** A time since crossing for a dot whose swell has not crossed that depth, so far. */
const NOT_YET = -1e6;
// The swell is left as it comes in, a plane wave, on the dots this far upstream of the centre:
// beyond the reef on every side.
const PLANE_WAVE_BEYOND = span * 0.43;
// The travel times are worked out by sweeping the picture from each corner in turn until they
// settle (the fast sweeping method); a dozen rounds is far more than it needs.
const MOST_ROUNDS = 12;
const SETTLED_WITHIN_SECONDS = 1e-3;
// A ray is followed this many dots at a time when a crossing is carried along it.
const DOTS_A_STEP = 1.5;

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

/**
 * How many seconds the bays of the reef's edge have made a swell late, so many metres outside the
 * line its waves break on, in this direction from the atoll's centre (`seaConfig.floorPicture.bays`).
 * `facing` is how squarely the reef there faces the swell: 1 head on, 0 where it runs along the reef,
 * and less in the lee.
 * It only ever grows on the way in, so that a crest has one place in every direction. (Slowed over
 * the bays instead, a swell came in twice there: once by itself, and once from the points beside.)
 */
function latenessInBays(outsideLine: number, direction: number, facing: number): number {
  const { secondsLate, outside, roundTheAtoll, uneven, turned, whereFacing } =
    seaConfig.floorPicture.bays;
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

function metresAt(dot: number): number {
  return (dot + 0.5) * METRES_A_DOT - span / 2;
}

/** The depth of the sea floor at each dot, positive down, averaged over its neighbours. */
function depthOfTheFloor(groundHeight: GroundHeight): Float32Array {
  const depth = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      depth[row * size + column] = -groundHeight(metresAt(column), metresAt(row));
    }
  }
  averageOver(depth, smoothedOver);
  return depth;
}

/**
 * Averages a picture over so many dots each way: along its rows, then along its columns. `channels` is how many
 * numbers it has to a dot, each averaged by itself.
 */
function averageOver(values: Float32Array, dotsEachWay: number, channels = 1): void {
  const lineAveraged = new Float32Array(size);
  for (const [step, lineStep] of [
    [channels, size * channels],
    [size * channels, channels],
  ]) {
    for (let line = 0; line < size * channels; line++) {
      // (each row's channels are lines of their own)
      const channel = line % channels;
      const lineStarts = ((line - channel) / channels) * lineStep + channel;
      let sum = 0;
      let count = 0;
      // (what comes into the average from ahead goes out of it behind: as quick over many dots as over few)
      for (let ahead = 0; ahead < size + dotsEachWay; ahead++) {
        if (ahead < size) {
          sum += values[lineStarts + ahead * step];
          count++;
        }
        const behind = ahead - 2 * dotsEachWay - 1;
        if (behind >= 0) {
          sum -= values[lineStarts + behind * step];
          count--;
        }
        if (ahead >= dotsEachWay) lineAveraged[ahead - dotsEachWay] = sum / count;
      }
      for (let along = 0; along < size; along++) {
        values[lineStarts + along * step] = lineAveraged[along];
      }
    }
  }
}

/**
 * When a swell reaches each dot, in seconds: 0 at the atoll's centre if the sea were open and deep
 * all the way.
 */
function arrivalTimes(
  depth: Float32Array,
  { towards, period }: Swell,
  openSeaSpeed: number,
  breakLineFromCentre: (direction: number) => number,
): Float32Array {
  const arrival = new Float32Array(size * size).fill(UNREACHED);
  const isGiven = new Uint8Array(size * size);
  // Seconds to cross a dot.
  const crossing = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const at = row * size + column;
      const x = metresAt(column);
      const z = metresAt(row);
      crossing[at] = METRES_A_DOT / swellSpeed(depth[at]);
      const along = x * towards[0] + z * towards[1];
      if (along < -PLANE_WAVE_BEYOND) {
        arrival[at] = along / openSeaSpeed;
        isGiven[at] = 1;
      }
    }
  }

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

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const x = metresAt(column);
      const z = metresAt(row);
      const direction = Math.atan2(z, x);
      const fromCentre = lengthOfSides(x, z);
      const outsideLine = fromCentre - breakLineFromCentre(direction);
      const facing = -(x * towards[0] + z * towards[1]) / fromCentre;
      arrival[row * size + column] += latenessInBays(outsideLine, direction, facing);
    }
  }

  // The swell comes to each dot by its quickest way, and where two ways meet, behind a shoal or in the lee of the
  // atoll, its crests have a corner. Water does not: a crest can bend only over a good share of its own length.
  const roundedOver = Math.round((crestsRounded.metresASecond * period) / METRES_A_DOT);
  for (let time = 0; time < crestsRounded.times; time++) averageOver(arrival, roundedOver);
  return arrival;
}

/**
 * For each break depth, the seconds since the swell first crossed water that shallow on its way to
 * each dot: negative where the crossing is still ahead of it, and no more than `longestKept`
 * either way. Four numbers a dot, one for each depth.
 */
function timesSinceCrossing(depth: Float32Array, arrival: Float32Array): Float32Array {
  const since = new Float32Array(size * size * CHANNELS).fill(NOT_YET);
  const last = size - 1;

  // The way the swell travels at each dot, as a step of DOTS_A_STEP dots.
  const stepColumns = new Float32Array(size * size);
  const stepRows = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const at = row * size + column;
      const alongRow = arrival[at + (column < last ? 1 : 0)] - arrival[at - (column > 0 ? 1 : 0)];
      const alongColumn =
        arrival[at + (row < last ? size : 0)] - arrival[at - (row > 0 ? size : 0)];
      const length = lengthOfSides(alongRow, alongColumn);
      if (length < 1e-9) continue;
      stepColumns[at] = (alongRow / length) * DOTS_A_STEP;
      stepRows[at] = (alongColumn / length) * DOTS_A_STEP;
    }
  }

  // The dots in the order the swell reaches them.
  const order = new Uint32Array(size * size);
  for (let at = 0; at < order.length; at++) order[at] = at;
  order.sort((a, b) => arrival[a] - arrival[b]);

  // What the four dots round a point between dots say, each weighed by how near it is. Only the
  // dots that know are counted; `found` says whether the nearest of them did.
  const corners = new Uint32Array(4);
  const weights = new Float32Array(4);
  function lookRound(column: number, row: number): void {
    const c = Math.max(0, Math.min(last - 1e-3, column));
    const r = Math.max(0, Math.min(last - 1e-3, row));
    const c0 = Math.floor(c);
    const r0 = Math.floor(r);
    const fc = c - c0;
    const fr = r - r0;
    corners[0] = r0 * size + c0;
    corners[1] = corners[0] + 1;
    corners[2] = corners[0] + size;
    corners[3] = corners[2] + 1;
    weights[0] = (1 - fc) * (1 - fr);
    weights[1] = fc * (1 - fr);
    weights[2] = (1 - fc) * fr;
    weights[3] = fc * fr;
  }
  function weighed(values: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < 4; i++) sum += values[corners[i]] * weights[i];
    return sum;
  }

  // What is carried along a ray is the moment of its crossing, which is the same all the way along
  // it: carrying the seconds since would add up a little error at every dot, differently on
  // neighbouring rays.
  //
  // Forwards, as the swell travels: a dot behind a crossing takes the crossing's moment from the
  // dots before it.
  const crossedAt = since;
  for (const at of order) {
    if (arrival[at] >= UNREACHED / 2) continue;
    const column = at % size;
    const row = (at - column) / size;
    lookRound(column - stepColumns[at], row - stepRows[at]);
    const arrivalBefore = Math.min(arrival[at], weighed(arrival));
    const depthBefore = weighed(depth);

    for (let level = 0; level < CHANNELS; level++) {
      let known = 0;
      let sum = 0;
      let nearest = 0;
      for (let i = 0; i < 4; i++) {
        const value = crossedAt[corners[i] * CHANNELS + level];
        if (weights[i] > weights[nearest]) nearest = i;
        if (value <= NOT_YET / 2) continue;
        known += weights[i];
        sum += value * weights[i];
      }
      const hasCrossedBefore = crossedAt[corners[nearest] * CHANNELS + level] > NOT_YET / 2;
      if (hasCrossedBefore && known > 0) {
        crossedAt[at * CHANNELS + level] = sum / known;
      } else if (depth[at] <= breakDepths[level]) {
        // It crosses between the dots before and this one: part of the way along.
        const fall = depthBefore - depth[at];
        const share = fall > 1e-6 ? (depthBefore - breakDepths[level]) / fall : 1;
        crossedAt[at * CHANNELS + level] =
          arrivalBefore + (arrival[at] - arrivalBefore) * Math.max(0, Math.min(1, share));
      }
    }
  }

  // Backwards: a dot ahead of a crossing takes its moment from the dots after it.
  for (let i = order.length - 1; i >= 0; i--) {
    const at = order[i];
    const column = at % size;
    const row = (at - column) / size;
    lookRound(column + stepColumns[at], row + stepRows[at]);

    for (let level = 0; level < CHANNELS; level++) {
      const here = at * CHANNELS + level;
      if (crossedAt[here] > NOT_YET / 2) continue;

      let known = 0;
      let sum = 0;
      for (let corner = 0; corner < 4; corner++) {
        const value = crossedAt[corners[corner] * CHANNELS + level];
        if (value <= NOT_YET / 2 || corners[corner] === at) continue;
        known += weights[corner];
        sum += value * weights[corner];
      }
      if (known > 0) crossedAt[here] = sum / known;
    }
  }

  // The seconds since: a swell that never crosses the depth is always a long way short of it.
  for (let at = 0; at < size * size; at++) {
    for (let level = 0; level < CHANNELS; level++) {
      const here = at * CHANNELS + level;
      const seconds = crossedAt[here] > NOT_YET / 2 ? arrival[at] - crossedAt[here] : -longestKept;
      since[here] = Math.max(-longestKept, Math.min(longestKept, seconds));
    }
  }
  spreadAlongCrests(since, stepColumns, stepRows);
  // (A crossing is carried along each ray by itself, which leaves neighbouring rays a little out of step: a wave's
  // crest would stand up raggedly along its length, dot by dot.)
  for (let time = 0; time < crossingsEvened.times; time++) {
    averageOver(since, crossingsEvened.dotsEachWay, CHANNELS);
  }
  return since;
}

/**
 * White water works its way along a crest into the wave beside it. A crossing is carried along each ray by itself, and
 * beside a passage one ray has crossed the reef where the next never will: the wave there was broken seconds ago and
 * not yet broken two metres on, with a wall of water across its crest between the two. So along a crest the seconds
 * since fall away no faster than `whiteSpreads.secondsAMetre`, from no more than `whiteSpreads.from`. (Along a ray they
 * may change as fast as a swell in the shallowest water has them.) Changes `since`.
 */
function spreadAlongCrests(
  since: Float32Array,
  stepColumns: Float32Array,
  stepRows: Float32Array,
): void {
  const last = size - 1;
  const alongCrest = whiteSpreads.secondsAMetre * METRES_A_DOT;
  const alongRay = (1.1 / swellSpeed(0)) * METRES_A_DOT;
  // Twice through the picture each way: a dot asks the four neighbours that were gone through before it.
  for (const step of [1, -1, 1, -1]) {
    for (let r = 0; r < size; r++) {
      const row = step > 0 ? r : last - r;
      for (let c = 0; c < size; c++) {
        const column = step > 0 ? c : last - c;
        const at = row * size + column;
        const rayColumn = stepColumns[at] / DOTS_A_STEP;
        const rayRow = stepRows[at] / DOTS_A_STEP;
        for (let neighbour = 0; neighbour < 4; neighbour++) {
          const columnOffset = neighbour === 3 ? -step : (neighbour - 1) * step;
          const rowOffset = neighbour === 3 ? 0 : -step;
          const fromColumn = column + columnOffset;
          const fromRow = row + rowOffset;
          if (fromColumn < 0 || fromColumn > last || fromRow < 0 || fromRow > last) continue;
          const from = fromRow * size + fromColumn;
          const fallsBy =
            alongRay * Math.abs(columnOffset * rayColumn + rowOffset * rayRow) +
            alongCrest * Math.abs(columnOffset * rayRow - rowOffset * rayColumn);
          for (let level = 0; level < CHANNELS; level++) {
            const spread = Math.min(since[from * CHANNELS + level], whiteSpreads.from) - fallsBy;
            if (spread > since[at * CHANNELS + level]) since[at * CHANNELS + level] = spread;
          }
        }
      }
    }
  }
}

// A half float as a number: sign, five bits of exponent, ten of fraction.
function fromHalfFloat(half: number): number {
  const sign = half & 0x8000 ? -1 : 1;
  const exponent = (half >> 10) & 0x1f;
  const fraction = half & 0x3ff;
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
}

/** The values as half floats for a texture, and rounded in place to what the texture will hold. */
function asTexture(values: Float32Array): DataTexture {
  const halves = new Uint16Array(values.length);
  for (let i = 0; i < values.length; i++) {
    halves[i] = DataUtils.toHalfFloat(values[i]);
    values[i] = fromHalfFloat(halves[i]);
  }
  const texture = new DataTexture(halves, size, size, RGBAFormat, HalfFloatType);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** What a picture of one number a dot says anywhere, read between its dots. */
function readBetweenDots(values: Float32Array): (x: number, z: number) => number {
  const last = size - 1;
  return (x, z) => {
    const across = Math.min(last, Math.max(0, ((x + span / 2) / span) * size - 0.5));
    const down = Math.min(last, Math.max(0, ((z + span / 2) / span) * size - 0.5));
    const column = Math.min(last - 1, Math.floor(across));
    const row = Math.min(last - 1, Math.floor(down));
    const alongRow = across - column;
    const alongColumn = down - row;
    const at = row * size + column;
    const near = values[at] * (1 - alongRow) + values[at + 1] * alongRow;
    const far = values[at + size] * (1 - alongRow) + values[at + size + 1] * alongRow;
    return near * (1 - alongColumn) + far * alongColumn;
  };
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
    seaConfig.crestPicture.breaks.reef,
  );
  const crestFollowed = (direction: number) =>
    followed[wrap(Math.floor((direction / FULL_TURN + 0.5) * followed.length), followed.length)];

  // A swell's delay is how far it has fallen behind a swell crossing open sea: a small number,
  // which a half float holds finely, where the arrival time itself is a large one.
  const floorValues = new Float32Array(size * size * CHANNELS);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const at = row * size + column;
      const x = metresAt(column);
      const z = metresAt(row);
      const delay = (arrival: Float32Array, [towardsX, towardsZ]: readonly [number, number]) =>
        Math.min(arrival[at] - (x * towardsX + z * towardsZ) / openSeaSpeed, 4 * longestKept);
      floorValues[at * CHANNELS] = delay(mainArrival, mainSwell.towards);
      floorValues[at * CHANNELS + 1] = delay(secondArrival, secondSwell.towards);
      floorValues[at * CHANNELS + 2] = depth[at];
      floorValues[at * CHANNELS + 3] = crestFollowed(Math.atan2(z, x));
    }
  }

  const floor = asTexture(floorValues);
  const breaks = asTexture(breakValues);
  return {
    span,
    size,
    floor,
    breaks,
    floorValues,
    breakValues,
    mainArrivalAt,
    crestFollowed,
    openSeaSpeed,
    madeInMilliseconds: performance.now() - startedAt,
  };
}
