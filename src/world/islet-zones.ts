import { FULL_TURN, lengthOfSides, smoothstep } from '../core/maths';
import type { GroundHeight, IslandRadius } from './landmarks';
import { worldConfig } from './world-config';

// Where a spot lies on the ring of land, as its plants sort themselves by. A real atoll islet
// wears its plants in belts that follow the shore: creepers on the back of the beach, a hedge of
// scrub, a belt of small trees, tall forest in the middle; and the belts are wide and cut low on
// the side the surf and the wind come from, and pinched to a few metres on the lagoon's
// (docs/ISLET.md, from docs/research/atoll-islet-land-plants.md). So a spot is known by how far
// it lies behind the back of each beach, and by how hard the sea beats on its ocean shore.

export interface IsletZones {
  /**
   * Metres behind the back of the ocean beach, where the plants begin, along the line to the
   * atoll's centre: negative on the beach itself. Where the land never rises to the back of a
   * beach (a low spit of sand), it is as if the back lay at the spit's highest line.
   */
  behindOceanBeach(x: number, z: number): number;
  /** The same from the lagoon's beach, on the same line. */
  behindLagoonBeach(x: number, z: number): number;
  /**
   * How hard the sea's salt beats on the ocean shore a spot lies behind, 0 to 1: most where the
   * swell breaks (the south) and where the trade wind blows onto the land (the east), least in
   * the lee.
   */
  exposure(x: number, z: number): number;
  /** How much of the grove of tall trees in the islet's middle stands over a spot, 0 to 1. */
  grove(x: number, z: number): number;
  /**
   * Whether a spot is in a stand of palms (1) or in a gap between two (0), where the broadleaved
   * trees have the light: a shore's wood is a stand of the one and then of the other.
   */
  palmStand(x: number, z: number): number;
}

const config = worldConfig.isletZones;
// The lines are kept for this many directions round the atoll, and looked for in steps this
// long, coming in from the sea: a metre is as near as a plant needs to know its place. (Finer,
// they would cost the start-up more of the ground's formula than they are worth.)
const DIRECTIONS = 360;
const STEP = 1;
const DEGREE = FULL_TURN / 360;

export function createIsletZones(
  groundHeight: GroundHeight,
  islandRadius: IslandRadius,
  /** How hard the sea beats on the reef in a direction, 0 round the north to 1 round the south. */
  seaExposure: (direction: number) => number,
  /** The way the wind blows, level and of unit length (x, z). */
  windBlows: readonly [number, number],
): IsletZones {
  // The back of each beach in each direction, as a distance from the atoll's centre.
  const oceanBeachBack = new Float32Array(DIRECTIONS);
  const lagoonBeachBack = new Float32Array(DIRECTIONS);
  for (let index = 0; index < DIRECTIONS; index++) {
    const direction = (index / DIRECTIONS) * FULL_TURN;
    const cos = Math.cos(direction);
    const sin = Math.sin(direction);
    const from = islandRadius(direction) + config.searchedFromBeyond;
    // The heights along the line, from the sea in.
    let highest = -Infinity;
    let highestAt = from;
    let oceanBack = NaN;
    let lagoonBack = NaN;
    for (let out = from; out > from - config.searchedOver; out -= STEP) {
      const height = groundHeight(cos * out, sin * out);
      if (height > highest) {
        highest = height;
        highestAt = out;
      }
      if (Number.isNaN(oceanBack) && height >= config.oceanBeachBack) oceanBack = out;
      // (the last place, going in, where the ground is still as high as the lagoon beach's back)
      if (!Number.isNaN(oceanBack) && height >= config.lagoonBeachBack) lagoonBack = out;
      if (!Number.isNaN(oceanBack) && height < 0) break;
    }
    oceanBeachBack[index] = Number.isNaN(oceanBack) ? highestAt : oceanBack;
    lagoonBeachBack[index] = Number.isNaN(lagoonBack) ? highestAt : lagoonBack;
  }

  const indexOf = (x: number, z: number): number => {
    const turns = Math.atan2(z, x) / FULL_TURN;
    return Math.floor((turns - Math.floor(turns)) * DIRECTIONS) % DIRECTIONS;
  };
  const behindOceanBeach = (x: number, z: number): number =>
    oceanBeachBack[indexOf(x, z)] - lengthOfSides(x, z);
  const behindLagoonBeach = (x: number, z: number): number =>
    lengthOfSides(x, z) - lagoonBeachBack[indexOf(x, z)];

  const { grove } = config;
  return {
    behindOceanBeach,
    behindLagoonBeach,
    exposure(x, z) {
      const direction = Math.atan2(z, x);
      // (the wind blows onto a shore that faces the way it comes from)
      const windOnshore = Math.max(
        0,
        -(Math.cos(direction) * windBlows[0] + Math.sin(direction) * windBlows[1]),
      );
      return Math.max(
        config.exposureInTheLee,
        seaExposure(direction),
        windOnshore * config.exposureToTheWind,
      );
    },
    grove(x, z) {
      const fromCentre = lengthOfSides(x, z);
      const direction = Math.atan2(z, x);
      // Its edge wanders in and out by a few metres, so that it is no arc of a ring.
      const wander = grove.edgeWanders * Math.sin(x * 0.19 + 1.3 * Math.sin(z * 0.23));
      const alongFromOneEnd = (direction - grove.fromDirection * DEGREE) * fromCentre;
      const alongFromTheOther = (grove.toDirection * DEGREE - direction) * fromCentre;
      const within = (metres: number): number =>
        smoothstep(-grove.edge, grove.edge, metres + wander);
      return (
        within(alongFromOneEnd) *
        within(alongFromTheOther) *
        within(behindOceanBeach(x, z) - grove.behindOceanBeach) *
        within(behindLagoonBeach(x, z) - grove.behindLagoonBeach)
      );
    },
    palmStand(x, z) {
      const { alongAStand, alongAPatch, turned, gapBelow, standAbove } = config.palmStands;
      const fromCentre = lengthOfSides(x, z);
      const along = Math.atan2(z, x) * fromCentre;
      const broad = Math.sin((along / alongAStand) * FULL_TURN + turned + 0.9 * Math.sin(z * 0.07));
      const fine = Math.sin((along / alongAPatch) * FULL_TURN + 1.3 * Math.sin(fromCentre * 0.11));
      return smoothstep(gapBelow, standAbove, 0.65 * broad + 0.35 * fine);
    },
  };
}
