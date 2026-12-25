import { lengthOfSides, mix, smoothstep } from '../../core/maths';
import type { Range } from '../../core/random';
import type { SeaReach } from '../../sea/sea-reach';
import type { Landmarks } from '../landmarks';
import { crownsOver, type Crown } from '../tree-cover-map';
import { worldConfig } from '../world-config';
import { GROUND_IN_A_MODEL } from './ground-in-a-model';
import { plantsConfig } from './plants-config';

// Where a spot of ground lies among all that decides what grows there: the belts that follow the
// shores, the way from home, the palms and trees over it. The kinds' own rules (kinds/) are made of
// these.

/** A spot of ground a plant is offered: where it is, and where that lies on the ring of land. */
export interface Spot {
  x: number;
  z: number;
  /** The ground's height above still sea level. */
  height: number;
  /** Metres behind the back of the ocean beach, and of the lagoon's: negative on the beach. */
  behindOcean: number;
  behindLagoon: number;
  /** How hard the sea's salt beats on its ocean shore, 0 in the lee to 1. */
  exposure: number;
  /** How much of the grove of tall trees stands over it, 0 to 1. */
  grove: number;
  /** Whether it is by one already there of the kind's group (plants-config.ts, `gathers`), and not a spot of its own. */
  isInAGroup: boolean;
}

/** A crown's litter lies within this share of how far the model's leaves reach, at their widest. */
export const CROWN_SHARE_OF_REACH = 0.8;

export const isOffGround = (height: number, [lowest, highest]: Range) =>
  height < lowest || height > highest;
/** Whether ground of this height is where the last high tides left what they carried. */
export const isOnTheTidesLine = (height: number) => !isOffGround(height, worldConfig.tidesLine);

// The belts, as so many metres behind the back of a beach (plants-config.ts, `belts`).
const { belts } = plantsConfig;
export const between = ([inTheLee, mostExposed]: Range, exposure: number) =>
  mix(inTheLee, mostExposed, exposure);
/** How much of a belt from `front` to `back` a spot so far in lies in, 0 to 1, its edges soft over `edge`. */
export const inBelt = (metresIn: number, front: number, back: number, edge: number) =>
  smoothstep(front - edge, front + edge, metresIn) *
  (1 - smoothstep(back - edge, back + edge, metresIn));
export const hedgeBegins = ({ exposure }: Spot) => between(belts.hedgeBegins, exposure);
export const hedgeEnds = (spot: Spot) =>
  hedgeBegins(spot) + between(belts.hedgeDeep, spot.exposure);

/** The furthest a plant's foot is set into the ground (m): none is over twice its model's size. */
const SUNK_AT_MOST = 2 * GROUND_IN_A_MODEL;

export interface GrowingPlacesDependencies {
  landmarks: Landmarks;
  /** How high the sea ever reaches, at a place. */
  seaReach: SeaReach;
  /** The palms' crowns: what falls from a palm, its fronds and its nuts, lies under it. */
  palmCrowns: readonly Crown[];
  /** The crowns of all that is planted so far: it grows as they are planted. */
  crowns: readonly Crown[];
}

export type GrowingPlaces = ReturnType<typeof createGrowingPlaces>;

export function createGrowingPlaces(dependencies: GrowingPlacesDependencies) {
  const { landmarks, seaReach, palmCrowns, crowns } = dependencies;
  const isUnderAPalm = crownsOver(palmCrowns);
  const isUnderAPalmsBunch = crownsOver(
    palmCrowns.map((crown) => ({
      ...crown,
      reach: crown.reach * plantsConfig.fallenFromPalms.theBunchIsWithin,
    })),
  );
  let underTheTrees: ((x: number, z: number) => boolean) | null = null;
  return {
    isUnderAPalm,
    isUnderAPalmsBunch,
    /** Whether a spot lies under a tree's crown. It is asked only once all the trees are planted. */
    isUnderATree: (x: number, z: number): boolean => {
      underTheTrees ??= crownsOver(crowns.filter(({ kind }) => kind === 'tree'));
      return underTheTrees(x, z);
    },
    /** The chance that a thing a palm drops lies at a spot: under a palm, or out in the open. */
    fallenHere: (x: number, z: number, [inTheOpen, underAPalm]: Range) =>
      isUnderAPalm(x, z) ? underAPalm : inTheOpen,
    /**
     * Whether the sea may reach the foot of what is planted at a spot: its square would be drawn
     * again into the picture of what is under the sea.
     */
    maySeaReach: ({ x, z, height }: Spot) => height - SUNK_AT_MOST <= seaReach.clearAbove(x, z),
    /** Most kinds stand thinner away from home. (No bare spit: at two fifths a far shore showed the sky through itself.) */
    fewerFarFromHome: (x: number, z: number) => 0.7 + 0.3 * landmarks.nearHome(x, z),
    /**
     * The scrub there, which nobody cuts, is over a man's head: under the palms it is what closes
     * the shore to the eye, and at a hedge's height there was sky between every two trunks.
     */
    tallerFarFromHome: (x: number, z: number) => 1 + 0.5 * landmarks.farFromHome(x, z),
    /**
     * How far a spot lies beyond the leaves of the nearest shrub planted so far (m): under 0 among
     * them. The hedge's young are shrubs too, so that one may stand by another, a step further out.
     */
    beyondTheNearestShrub: (x: number, z: number): number => {
      let nearest = Infinity;
      for (const crown of crowns) {
        if (crown.kind !== 'shrub') continue;
        const beyond = lengthOfSides(crown.x - x, crown.z - z) - crown.reach / CROWN_SHARE_OF_REACH;
        if (beyond < nearest) nearest = beyond;
      }
      return nearest;
    },
  };
}
