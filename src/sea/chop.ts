import type { Vector4 } from 'three';
import { lagoonIsClosedIn, lagoonsWindHasRaised } from 'virtual:wave-timing';
import { FULL_TURN, clamp, lengthOfSides, mix, smoothstep } from '../core/maths';
import { glslFloat, glslVec2 } from '../shaders/defines';
import type { Point } from '../world/landmarks';
import { seaConfig } from './sea-config';

// The chop: the waves the wind raises here, too short for the swells' model and too long to be
// ripples. Eight trains of them run through each other, each of its own length and going its own way
// about the wind's; how high each stands goes by the wind. waves.glsl moves the sea's meshes by them,
// four trains at a time; this holds the numbers both use, and the program's copy of the sum.

const config = seaConfig.chop;
const GRAVITY = 9.81;
const TRAINS_AT_A_TIME = 4;

export interface Chop {
  /** The trains as the shader has them, for waves.glsl. */
  readonly defines: Readonly<Record<string, string>>;
  /** Has the sea be as this wind raises it once it has blown for a while (0 to 1). */
  raise: (wind: number) => void;
  /**
   * How high the chop's surface stands over the still sea at a spot where so much of it stands (chopStandsAt),
   * so open to the wind (chopIsOpen), and the swell has left so many metres of water: waves.glsl's
   * chopAt, for an eye close by.
   */
  heightAt: (
    x: number,
    z: number,
    time: number,
    stands: number,
    open: number,
    waterLeft: number,
  ) => number;
  /** The same in the lagoon: waves.glsl's chopInLagoon. */
  heightInLagoon: (
    x: number,
    z: number,
    time: number,
    stands: number,
    waterLeft: number,
    /** Metres in from where the ocean's mesh ends. */
    metresIn: number,
  ) => number;
}

/** How high a train of this length (m) stands above the still sea in this wind (0 to 1), in metres. */
function heightInWind(length: number, wind: number): number {
  const { steepness, longest, noneBelowWind } = config;
  const longestNow = longest.inACalm + longest.more * Math.pow(wind, longest.byWind);
  const steep = mix(steepness.inLightAir, steepness.inFullWind, wind);
  const isRaised = Math.exp(-0.625 * (length / longestNow) ** 2);
  return (steep * length * isRaised * smoothstep(0, noneBelowWind, wind)) / FULL_TURN;
}

/**
 * @param windDirection The way the wind blows, level and of unit length (x, z).
 * @param inlet Where the lagoon opens to the ocean's reef.
 * @param heights Where the trains' heights are kept, the four longest first: uniforms of the waves' shaders.
 */
export function createChop(
  windDirection: readonly [number, number],
  inlet: Point,
  heights: { long: Vector4; short: Vector4 },
): Chop {
  const trains = config.trains.map(({ length, offWind, sheltered, inLagoon, shownWithin }) => {
    const turnsAMetre = FULL_TURN / length;
    const [sine, cosine] = [Math.sin(offWind), Math.cos(offWind)];
    return {
      length,
      sheltered,
      inLagoon,
      shownWithin,
      alongX: turnsAMetre * (windDirection[0] * cosine - windDirection[1] * sine),
      alongZ: turnsAMetre * (windDirection[0] * sine + windDirection[1] * cosine),
      // (as fast as a wave of that length goes in deep water)
      pace: Math.sqrt(GRAVITY * turnsAMetre),
    };
  });
  type Train = (typeof trains)[number];
  const four = (from: number, numberOf: (train: Train) => number) =>
    `vec4(${trains
      .slice(from, from + TRAINS_AT_A_TIME)
      .map((train) => glslFloat(numberOf(train)))
      .join(',')})`;
  const definesOf = (name: string, from: number) => ({
    [`${name}_X`]: four(from, (train) => train.alongX),
    [`${name}_Z`]: four(from, (train) => train.alongZ),
    [`${name}_PACE`]: four(from, (train) => train.pace),
    [`${name}_SHELTERED`]: four(from, (train) => train.sheltered),
    [`${name}_IN_LAGOON`]: four(from, (train) => train.inLagoon),
    [`${name}_SHOWN_WITHIN`]: four(from, (train) => train.shownWithin),
  });
  const now = trains.map(() => 0);
  const { bentBy, bends, bendsFrom, peaked, leans, heapsUp, troughsTake } = config;

  /**
   * waves.glsl's chopWhere, of trains that stand as high as they do in a place so open to the wind; or, by how closed in
   * it is, as the lagoon's do where its wind has raised so much of them.
   */
  function heightWhere(
    x: number,
    z: number,
    time: number,
    stands: number,
    waterLeft: number,
    open: number,
    closedIn: number,
    raised: number,
  ): number {
    if (stands <= 0) return 0;
    const bentX = x + bentBy * Math.sin(z * bends[0] + bendsFrom[0]);
    const bentZ = z + bentBy * Math.sin(x * bends[1] + bendsFrom[1]);
    let height = 0;
    let squares = 0;
    for (let i = 0; i < trains.length; i++) {
      const { alongX, alongZ, pace, sheltered, inLagoon } = trains[i];
      const turned = bentX * alongX + bentZ * alongZ - time * pace;
      const cosine = Math.cos(turned);
      const crest =
        cosine + peaked * (2 * cosine * cosine - 1) + 2 * leans * Math.sin(turned) * cosine;
      const high = now[i] * mix(mix(sheltered, 1, open), inLagoon * raised, closedIn);
      height += high * crest;
      squares += high * high;
    }
    const inTypicalHeights = height / Math.sqrt(0.5 * squares + 1e-4);
    const heaps = heapsUp.by * clamp(inTypicalHeights, -heapsUp.within, heapsUp.within);
    const free = stands * height * (1 + heaps);
    const takes = troughsTake * Math.max(waterLeft, 0.05);
    return Math.max(free, 0) - takes * (1 - Math.exp(Math.min(free, 0) / takes));
  }

  return {
    defines: {
      ...definesOf('CHOP_LONG', 0),
      ...definesOf('CHOP_SHORT', TRAINS_AT_A_TIME),
      CHOP_BENT_BY: glslFloat(bentBy),
      CHOP_BENDS: `vec2(${bends.map(glslFloat).join(',')})`,
      CHOP_BENDS_FROM: `vec2(${bendsFrom.map(glslFloat).join(',')})`,
      CHOP_PEAKED: glslFloat(peaked),
      CHOP_LEANS: glslFloat(leans),
      CHOP_HEAPS_UP: glslFloat(heapsUp.by),
      CHOP_HEAPS_WITHIN: glslFloat(heapsUp.within),
      CHOP_TROUGHS_TAKE: glslFloat(troughsTake),
      CHOP_BLOWN: glslVec2(windDirection[0], windDirection[1]),
      LAGOON_INLET: glslVec2(inlet.x, inlet.z),
    },

    raise(wind) {
      trains.forEach(({ length }, index) => {
        now[index] = heightInWind(length, clamp(wind, 0, 1));
      });
      heights.long.set(now[0], now[1], now[2], now[3]);
      heights.short.set(now[4], now[5], now[6], now[7]);
    },

    heightAt: (x, z, time, stands, open, waterLeft) =>
      heightWhere(x, z, time, stands, waterLeft, open, 0, 0),

    heightInLagoon(x, z, time, stands, waterLeft, metresIn) {
      const closedIn = lagoonIsClosedIn(lengthOfSides(x - inlet.x, z - inlet.z), metresIn);
      const raised = lagoonsWindHasRaised(x * windDirection[0] + z * windDirection[1]);
      return heightWhere(x, z, time, stands, waterLeft, 0, closedIn, raised);
    },
  };
}
