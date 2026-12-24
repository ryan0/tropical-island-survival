import { FULL_TURN, lengthOfSides, smoothstep } from '../core/maths';
import type { Random } from '../core/random';
import { worldConfig } from './world-config';

export interface Point {
  x: number;
  z: number;
}

/** Height of the ground at a point; below zero it is under the sea. */
export type GroundHeight = (x: number, z: number) => number;
/** Distance from the atoll's centre to the outer shoreline, in a direction. */
export type IslandRadius = (direction: number) => number;

export interface Landmarks {
  /** Roughly the middle of the home islet. */
  home: Point;
  /** Where the ocean beach in front of home is. */
  homeShoreZ: number;
  hut: Point;
  /** The campfire. */
  fire: Point;
  pier: {
    x: number;
    /** Where it leaves the beach. */
    z0: number;
    length: number;
  };
  /** The footpaths, as stretches from one point to another: beach - fork - hut, fork - lagoon beach. */
  paths: readonly (readonly [from: Point, to: Point])[];
  /** The ocean shoreline of the southern side: coming in from the sea along `x`, the first z where the ground reaches `height`. */
  shoreZ(x: number, height: number): number;
  /** How far a point is from the nearest footpath. */
  pathDistance(x: number, z: number): number;
  /** 1 on and around the home islet, falling to 0.2 on the far side of the atoll. */
  nearHome(x: number, z: number): number;
  /** How far from home a spot is: 0 within a walk of it, 1 on the far side of the lagoon. */
  farFromHome(x: number, z: number): number;
  /**
   * A random point on or near the ring of land, roughly evenly by area, for scattering things:
   * anywhere round the atoll, or between two directions from its centre (radians).
   */
  ringPoint(random: Random, between?: readonly [from: number, to: number]): Point;
}

const config = worldConfig.landmarks;
const WHOLE_RING = [0, FULL_TURN] as const;
// The shorelines are searched for in steps this long.
const STEP = 0.25;

/** A stretch of path from one point to another that goes round by a point so far to its side (m), as feet do. */
function bending(from: Point, to: Point, by: number): (readonly [from: Point, to: Point])[] {
  const alongX = to.x - from.x;
  const alongZ = to.z - from.z;
  const aside = by / lengthOfSides(alongX, alongZ);
  const bend: Point = {
    x: from.x + alongX / 2 - alongZ * aside,
    z: from.z + alongZ / 2 + alongX * aside,
  };
  return [
    [from, bend],
    [bend, to],
  ];
}

export function createLandmarks(groundHeight: GroundHeight, islandRadius: IslandRadius): Landmarks {
  function shoreZ(x: number, height: number): number {
    for (let z = 330; z > 60; z -= STEP) if (groundHeight(x, z) >= height) return z;
    return 150;
  }

  const homeShoreZ = shoreZ(config.homeX, config.beachHeight);
  const home: Point = { x: config.homeX, z: homeShoreZ - config.homeInland };
  const hut: Point = {
    x: config.hutX,
    z: shoreZ(config.hutX, config.beachHeight) - config.hutInland,
  };

  /** The lagoon shoreline of the home islet: walking north from its middle along `x`, the first z where the ground is below `height`. */
  function lagoonZ(x: number, height: number): number {
    for (let z = home.z; z > 20; z -= STEP) if (groundHeight(x, z) < height) return z;
    return home.z - 30;
  }

  const beach: Point = { x: 0, z: homeShoreZ - 2 };
  const fork: Point = { x: -7, z: hut.z + 12 };
  const hutDoor: Point = { x: -16, z: hut.z + 5.5 };
  const towardsLagoon: Point = { x: -2, z: hut.z - 6 };
  const lagoonBeach: Point = { x: 4, z: lagoonZ(4, config.lagoonPathEndsAt) };
  const paths = [
    ...bending(beach, fork, config.pathsBendBy),
    [fork, hutDoor],
    [fork, towardsLagoon],
    ...bending(towardsLagoon, lagoonBeach, -config.pathsBendBy),
  ] as const;

  const farFromHome = (x: number, z: number): number =>
    smoothstep(
      config.nearHomeWithin,
      config.farFromHomeBeyond,
      lengthOfSides(x - home.x, z - home.z),
    );

  return {
    home,
    homeShoreZ,
    hut,
    fire: {
      x: config.fireX,
      z: shoreZ(config.fireX, config.beachHeight) - config.fireInland,
    },
    pier: {
      x: config.pierX,
      z0: shoreZ(config.pierX, config.pierBeachHeight) - config.pierBehindBeach,
      length: config.pierLength,
    },
    paths,
    shoreZ,

    pathDistance(x, z) {
      let nearest = 1e9;
      for (const [from, to] of paths) {
        const fromX = x - from.x;
        const fromZ = z - from.z;
        const alongX = to.x - from.x;
        const alongZ = to.z - from.z;
        const share = Math.max(
          0,
          Math.min(1, (fromX * alongX + fromZ * alongZ) / (alongX * alongX + alongZ * alongZ)),
        );
        const distance = lengthOfSides(fromX - alongX * share, fromZ - alongZ * share);
        if (distance < nearest) nearest = distance;
      }
      return nearest;
    },

    nearHome: (x, z) => 1 - (1 - config.shareFarFromHome) * farFromHome(x, z),
    farFromHome,

    ringPoint(random, [from, to] = WHOLE_RING) {
      const direction = from + random() * (to - from);
      const outer = islandRadius(direction) + 4;
      const inner = outer - 82;
      const distance = Math.sqrt(inner * inner + random() * (outer * outer - inner * inner));
      return { x: Math.cos(direction) * distance, z: Math.sin(direction) * distance };
    },
  };
}
