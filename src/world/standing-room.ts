import { lengthOfSides } from '../core/maths';

// What stands where on the land, and the one rule for what may stand beside what. Every kind of
// plant once chose its spots alone, knowing no other kind's, and so a lily stood inside a shrub, a
// shrub's leaves came through a pandanus's, and two palms leaned through each other (Ryan, 6
// December 2026: "we want to avoid different trees and shrubs clipping into each other unless it
// is in a way which looks correct"). Now each thing planted asks here for room first, the largest
// things first, and is written down when it takes it.
//
// What looks correct, and is allowed: shrubs of a hedge run into one another, as a hedge is one
// mass; a trunk stands at a shrub's edge, as scrub grows round a palm's foot; a shrub or a lily
// stands under a crown that begins well above it; creepers run in under a shrub's edge. What is
// not: wood through wood; a trunk up through a shrub's middle; one plant's leaves in among
// another's at the same height; a small plant swallowed by a larger.

/** Which of the land's three storeys a plant belongs to. */
export type Storey = 'tree' | 'shrub' | 'ground';

/**
 * The companies of trees whose crowns run into one another: a palm's fronds among the next palm's
 * and over a grove's closed roof; and the small broadleaved trees, each kind among its own, which
 * grow into thickets with one dome of leaves on several trunks.
 */
export type CrownsThatMeet = 'high roof' | 'cordia' | 'heliotrope';

export interface Standing {
  x: number;
  z: number;
  storey: Storey;
  /** How far its wood reaches from its middle at the ground (a pandanus's cone of roots): 0 for a thing with none. */
  wood: number;
  /** How far its leaves reach from its middle, level. */
  crown: number;
  /** The heights above the ground its leaves begin at and reach to. */
  leavesFrom: number;
  leavesTo: number;
  /** A mat of creepers, which may lie in under the edge of a shrub. */
  creeps?: boolean;
  /** A tree whose crown runs into those of its own company and looks right so. */
  crownsMeet?: CrownsThatMeet;
}

export interface StandingRoom {
  /** Whether a thing could stand so without running into anything that stands already. */
  hasRoomFor(candidate: Standing): boolean;
  /** Writes down a thing that has been planted. */
  take(standing: Standing): void;
  /**
   * Whether a small thing with no leaves to speak of (a tuft of grass, a flower) would be inside
   * a shrub or a trunk here; with `reach`, whether a thing that reaches so far from its foot
   * (m) would lie against wood.
   */
  isTakenAt(x: number, z: number, reach?: number): boolean;
  /**
   * How high over the ground the highest leaves reach (m) of whatever has its crown within so far
   * of a place, level, and its leaves beginning lower than `beginBelow`; 0 where there is none.
   */
  leavesOver(x: number, z: number, within: number, beginBelow?: number): number;
  /** How many things stand, and how many pairs of them break the rule: none, if everything asked first. */
  count(): { standing: number; clashes: number };
}

// The rule's numbers. Distances are metres; shares are of a crown's reach.
const RULE = {
  /** Wood keeps this far from wood. */
  woodClear: 0.25,
  /** A trunk may be no nearer a shrub's middle than this share of the shrub's reach: at its edge. */
  trunkAtAShrubsEdge: 0.7,
  /** Two shrubs' middles are no nearer than this share of their reaches together: they merge, and are still two. */
  shrubsMerge: 0.5,
  /** Leaves at the same height keep this share of their reaches together apart. */
  crownsMeet: 0.6,
  /** A thing counts as reaching into a crown if it comes within this of where the crown's leaves begin. */
  underACrownBy: 0.25,
  /** A plant of the ground is no nearer a shrub's middle than this share of the shrub's reach; creepers, this. */
  groundAtAShrub: 0.9,
  creepersAtAShrub: 0.6,
  /** Its own reach counts for this share in keeping it from a shrub or a trunk. */
  ownReachCounts: 0.3,
  /** Two plants of the ground that are not creepers keep this share of their reaches together apart. */
  groundMeets: 0.6,
  /** A tuft of grass or a flower is inside a shrub within this share of its reach, and at a trunk within this of its wood. */
  smallThingInAShrub: 0.75,
  smallThingAtWood: 0.1,
} as const;

/** The side of the squares the standing things are kept by: any two that could touch are in neighbouring squares. */
const SQUARE = 12;
const SQUARES_IN_A_ROW = 4096;

/** Whether two things, standing as they do, break the rule of space. */
function clash(a: Standing, b: Standing): boolean {
  const apart = lengthOfSides(a.x - b.x, a.z - b.z);
  if (a.wood > 0 && b.wood > 0 && apart < a.wood + b.wood + RULE.woodClear) return true;
  if (a.storey === 'shrub' && b.storey === 'shrub') {
    return apart < RULE.shrubsMerge * (a.crown + b.crown);
  }
  const [lower, upper] = a.leavesTo <= b.leavesTo ? [a, b] : [b, a];
  const reachesIntoTheCrown = lower.leavesTo > upper.leavesFrom - RULE.underACrownBy;
  if (a.storey === 'tree' && b.storey === 'tree') {
    if (a.crownsMeet !== undefined && a.crownsMeet === b.crownsMeet) return false;
    return reachesIntoTheCrown && apart < RULE.crownsMeet * (a.crown + b.crown);
  }
  if (a.storey === 'ground' && b.storey === 'ground') {
    if (a.creeps === true || b.creeps === true) return false;
    return apart < RULE.groundMeets * (a.crown + b.crown);
  }
  if (upper.storey === 'tree') {
    // A shrub or a plant of the ground by a tree: clear of its trunk, and of its leaves if they
    // hang as low as it stands high.
    const atTheTrunk =
      lower.storey === 'shrub'
        ? upper.wood + RULE.trunkAtAShrubsEdge * lower.crown
        : upper.wood + RULE.woodClear + RULE.ownReachCounts * lower.crown;
    if (upper.wood > 0 && apart < atTheTrunk) return true;
    return reachesIntoTheCrown && apart < upper.crown * 0.85 + RULE.ownReachCounts * lower.crown;
  }
  // A plant of the ground by a shrub (whichever is the taller).
  const [shrub, small] = a.storey === 'shrub' ? [a, b] : [b, a];
  const share = small.creeps === true ? RULE.creepersAtAShrub : RULE.groundAtAShrub;
  return apart < share * shrub.crown + RULE.ownReachCounts * small.crown;
}

export function createStandingRoom(): StandingRoom {
  const everything: Standing[] = [];
  const orderOf = new Map<Standing, number>();
  const bySquare = new Map<number, Standing[]>();
  const squareOf = (x: number, z: number) =>
    Math.floor(z / SQUARE) * SQUARES_IN_A_ROW + Math.floor(x / SQUARE);

  /** Whether any standing thing near a spot fails a test. */
  function anyNear(x: number, z: number, fails: (other: Standing) => boolean): boolean {
    for (let alongZ = -1; alongZ <= 1; alongZ++) {
      for (let alongX = -1; alongX <= 1; alongX++) {
        const square = bySquare.get(squareOf(x + alongX * SQUARE, z + alongZ * SQUARE));
        if (square?.some(fails) === true) return true;
      }
    }
    return false;
  }

  return {
    hasRoomFor: (candidate) =>
      !anyNear(candidate.x, candidate.z, (other) => clash(candidate, other)),

    take(standing) {
      orderOf.set(standing, everything.length);
      everything.push(standing);
      const key = squareOf(standing.x, standing.z);
      const square = bySquare.get(key);
      if (square === undefined) bySquare.set(key, [standing]);
      else square.push(standing);
    },

    isTakenAt: (x, z, reach = 0) =>
      anyNear(x, z, (other) => {
        const apart = lengthOfSides(other.x - x, other.z - z);
        if (other.wood > 0 && apart < other.wood + RULE.smallThingAtWood + reach) return true;
        return other.storey === 'shrub' && apart < RULE.smallThingInAShrub * other.crown;
      }),

    leavesOver(x, z, within, beginBelow = Infinity) {
      let highest = 0;
      anyNear(x, z, (other) => {
        if (
          other.leavesFrom < beginBelow &&
          lengthOfSides(other.x - x, other.z - z) < other.crown + within
        ) {
          highest = Math.max(highest, other.leavesTo);
        }
        return false;
      });
      return highest;
    },

    count() {
      let clashes = 0;
      for (const [index, standing] of everything.entries()) {
        if (
          anyNear(
            standing.x,
            standing.z,
            (other) => (orderOf.get(other) ?? 0) > index && clash(standing, other),
          )
        ) {
          clashes++;
        }
      }
      return { standing: everything.length, clashes };
    },
  };
}
