import {
  hgt,
  alongReef,
  alongReefZones,
  behindCrestStrip,
  gardenBasins,
  inletX,
  inletZ,
  ridgeFor,
  reefHighGround,
  seaExposure,
  stripHeads,
  islandR,
  landW,
  offshoreOfReef,
  openSea,
  openSeaAt,
  passGap,
  sandbankX,
  sandbankZ,
  shoreH,
} from 'virtual:island-shape';
import type { GroundHeight, IslandRadius, Point } from './landmarks';
import { lengthOfSides } from '../core/maths';

/**
 * The shape of the island as the program sees it. It is written once, in island-shape/*.glsl,
 * for the shaders; the build turns the same formulas into these functions.
 * A direction is the angle from the atoll's centre: 0 east, a quarter turn south.
 */
export interface IslandShape {
  groundHeight: GroundHeight;
  radius: IslandRadius;
  /**
   * The reef's zones lie at the same distances along the reef all round the atoll, though the reef
   * is narrower round the north: a distance off the ocean beach in a direction as the distance
   * along the reef; and how far from the atoll's centre a distance along the reef lies there.
   */
  alongReef: (offshore: number, direction: number) => number;
  reefFromCentre: (along: number, direction: number) => number;
  /** How wide the ring of land is. */
  landWidth: (direction: number) => number;
  /** How much of the pass through the reef lies in a direction: 0 where there is none. */
  passGap: (direction: number) => number;
  /**
   * How open a direction is to the swell at the beach: 1 everywhere but at the inlet through the
   * sandbar; and the same a distance off the beach, where the swell soon runs again.
   */
  openSea: (direction: number) => number;
  openSeaAt: (direction: number, offshore: number) => number;
  /** The ground's height as the waves feel it: the island's shape without what stands in the lagoon. */
  shoreHeight: (x: number, z: number) => number;
  /** The middle of the sandbank in the lagoon. */
  sandbank: Point;
  /** Where the lagoon opens to the ocean's reef, through the sandbar in the north. */
  inlet: Point;
  /**
   * What stands where on the ocean's reef, each 0 to 1: how hard the sea beats on it in a
   * direction (0 round the north, 1 round the south); the floor of one of the gardens' deep
   * basins; a flat-topped head of the strip behind the crest; and the reef's high ground, where
   * coral and rock grow and sand does not lie.
   */
  seaExposure: (direction: number) => number;
  gardenBasin: (x: number, z: number) => number;
  headBehindCrest: (x: number, z: number) => number;
  reefHighGround: (x: number, z: number) => number;
  /** How far along the reef's zones a spot lies, from the ocean beach outwards (metres). */
  alongTheReef: (x: number, z: number) => number;
}

/** How far along the reef's zones a spot lies, as island.glsl reckons it. */
function alongTheReef(x: number, z: number): number {
  const direction = Math.atan2(z, x);
  return alongReefZones(x, z, alongReef(lengthOfSides(x, z) - islandR(direction), direction));
}

export function createIslandShape(): IslandShape {
  return {
    groundHeight: hgt,
    radius: islandR,
    alongReef,
    reefFromCentre: (along, direction) => islandR(direction) + offshoreOfReef(along, direction),
    landWidth: landW,
    passGap,
    openSea,
    openSeaAt,
    shoreHeight: shoreH,
    sandbank: { x: sandbankX(), z: sandbankZ() },
    inlet: { x: inletX(), z: inletZ() },
    seaExposure,
    gardenBasin: (x, z) => gardenBasins(x, z, alongTheReef(x, z)),
    headBehindCrest: (x, z) =>
      behindCrestStrip(alongTheReef(x, z), ridgeFor(seaExposure(Math.atan2(z, x)))) *
      stripHeads(x, z),
    reefHighGround,
    alongTheReef,
  };
}
