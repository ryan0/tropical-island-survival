import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { type Random, ofItsOwn } from '../../core/random';
import type { IsletZones } from '../islet-zones';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import { spotBeside } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import type { StandingRoom } from '../standing-room';
import { type PalmGroups, palmsConfig } from './palms-config';

// Where the palms stand: round the ring of land in groups, on the sandbank, along the shores away
// from home; and the young ones under the grown, as nuts fall.

export interface PalmGround {
  /** What stands where: each young palm asks it for room. */
  standingRoom: StandingRoom;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** Where a spot lies on the ring of land. */
  isletZones: IsletZones;
  /** The middle of the sandbank in the lagoon, where three palms stand. */
  sandbank: Point;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
}

export interface PalmSpot {
  x: number;
  z: number;
  /** The height of the ground there. */
  ground: number;
  /** Whether the lagoon's beach is the nearer of the two: a palm leans out over the nearer water. */
  isByLagoon: boolean;
  /** Whether it is one of those that fill the shores away from home (palms-config.ts, `away`). */
  isAway: boolean;
  /**
   * Whether it is a palm of home's shore left out, its spot being in a gap between two stands.
   * (It keeps its place among the rest, and draws its random numbers: so that no other changes.)
   */
  isLeftOut: boolean;
  /** The first palm of the group it stands in, which it leans away from; null for that palm, and for one by itself. */
  leansFrom: Point | null;
}

/** One planting of palms round the ring: how many, by what rule, and among which that stand already. */
interface Planting {
  random: Random;
  count: number;
  tries: number;
  ground: readonly [lowest: number, highest: number];
  apart: number;
  gathers: PalmGroups;
  shareInSaltFront: number;
  /** The chance that a spot is planted. */
  chanceAt: (x: number, z: number) => number;
  among: readonly PalmSpot[];
  isAway: boolean;
}

function spotsOf(
  planting: Planting,
  { groundHeight, landmarks, isletZones }: PalmGround,
): PalmSpot[] {
  const { clearOfHut, clearOfPaths } = palmsConfig;
  const { random, count, tries, ground, shareInSaltFront, among, isAway, gathers } = planting;
  const { hut } = landmarks;
  const spots: PalmSpot[] = [];
  const isTooNear = (others: readonly PalmSpot[], x: number, z: number, apart: number) =>
    others.some((spot) => lengthOfSides(spot.x - x, spot.z - z) < apart);
  // Those that found a spot of their own; every one after the first so many stands by one of them.
  const firstOfEach: PalmSpot[] = [];
  for (let attempt = 0; spots.length < count && attempt < tries; attempt++) {
    const leansFrom =
      firstOfEach.length < gathers.groups
        ? null
        : firstOfEach[Math.floor(random() * firstOfEach.length)];
    const { x, z } =
      leansFrom === null
        ? landmarks.ringPoint(random)
        : spotBeside(random, leansFrom, gathers.within);
    if (leansFrom === null && random() > planting.chanceAt(x, z)) continue;
    const apart = leansFrom === null ? planting.apart : gathers.apart;
    const height = groundHeight(x, z);
    if (height < ground[0] || height > ground[1]) continue;
    if (lengthOfSides(x - hut.x, z - hut.z) < clearOfHut) continue;
    if (landmarks.pathDistance(x, z) < clearOfPaths) continue;
    if (isTooNear(spots, x, z, apart) || isTooNear(among, x, z, apart)) continue;
    // No coconut comes up in the shade of the grove, and few stand in the salt at the hedge's front.
    if (isletZones.grove(x, z) > palmsConfig.noneUnderGrove) continue;
    const behindOcean = isletZones.behindOceanBeach(x, z);
    if (behindOcean < palmsConfig.saltFront && random() > shareInSaltFront) continue;

    const { shareInAGap } = palmsConfig;
    const staysBelow = shareInAGap + (1 - shareInAGap) * isletZones.palmStand(x, z);
    const spot: PalmSpot = {
      x,
      z,
      ground: height,
      isByLagoon: isletZones.behindLagoonBeach(x, z) < behindOcean,
      isAway,
      isLeftOut: !isAway && ofItsOwn(x, z, 9) > staysBelow,
      leansFrom,
    };
    spots.push(spot);
    if (leansFrom === null) firstOfEach.push(spot);
  }
  return spots;
}

/** Where the grown palms stand. */
export function findSpots(random: Random, awayRandom: Random, on: PalmGround): PalmSpot[] {
  const { groundHeight, landmarks, sandbank, isInRock } = on;
  const { away } = palmsConfig;
  const spots = spotsOf(
    {
      ...palmsConfig,
      random,
      chanceAt: (x, z) =>
        palmsConfig.plantedAnywhere + palmsConfig.plantedNearHome * landmarks.nearHome(x, z),
      among: [],
      isAway: false,
    },
    on,
  );
  for (const [fromMiddleX, fromMiddleZ] of palmsConfig.onTheSandbank) {
    const x = sandbank.x + fromMiddleX;
    const z = sandbank.z + fromMiddleZ;
    const ground = groundHeight(x, z);
    spots.push({
      x,
      z,
      ground,
      isByLagoon: true,
      isAway: false,
      isLeftOut: false,
      leansFrom: null,
    });
  }
  spots.push(
    ...spotsOf(
      {
        ...away,
        random: awayRandom,
        chanceAt: (x, z) => Math.max(away.plantedNearHome, landmarks.farFromHome(x, z) ** 2),
        among: spots,
        isAway: true,
      },
      on,
    ),
  );
  // No palm grows through a rock. They are dropped only now, so that the rest stand where they
  // would without the rocks.
  return spots.filter((spot) => !isInRock(spot.x, spot.z, palmsConfig.clearOfRocks));
}

/** One planting of young palms: under which of the grown ones, how many, and how much larger than the usual. */
export interface YoungPlanting {
  random: Random;
  under: readonly PalmSpot[];
  count: number;
  tries: number;
  larger: number;
}

/** Where the young palms stand: each near a grown one, as nuts fall. */
export function findYoungSpots(
  { random, under, count, tries, larger }: YoungPlanting,
  grown: readonly PalmSpot[],
  { standingRoom, groundHeight, landmarks, isletZones, isInRock }: PalmGround,
): PalmSpot[] {
  const { young } = palmsConfig;
  const spots: PalmSpot[] = [];
  if (under.length === 0) return spots;
  for (let attempt = 0; spots.length < count && attempt < tries; attempt++) {
    const parent = under[Math.floor(random() * under.length)];
    const way = random() * FULL_TURN;
    const away =
      young.fromAGrownPalm[0] + random() * (young.fromAGrownPalm[1] - young.fromAGrownPalm[0]);
    const x = parent.x + Math.cos(way) * away;
    const z = parent.z + Math.sin(way) * away;
    const height = groundHeight(x, z);
    if (height < young.ground[0] || height > young.ground[1]) continue;
    if (lengthOfSides(x - landmarks.hut.x, z - landmarks.hut.z) < young.clearOfHut) continue;
    if (landmarks.pathDistance(x, z) < young.clearOfPaths) continue;
    if (isletZones.grove(x, z) > palmsConfig.noneUnderGrove) continue;
    if (isletZones.behindOceanBeach(x, z) < young.behindOceanBeach) continue;
    if (isInRock(x, z, young.clearOfRocks)) continue;
    const isClear = (others: readonly PalmSpot[], by: number) =>
      others.every((other) => lengthOfSides(other.x - x, other.z - z) >= by);
    if (!isClear(spots, young.apart) || !isClear(grown, young.fromAGrownPalm[0])) continue;
    // It asks for room as a shrub does: a fountain of fronds from the ground, twice a man's height.
    const asStanding = {
      x,
      z,
      storey: 'shrub' as const,
      wood: young.standsAs.wood,
      crown: young.standsAs.crown * larger,
      leavesFrom: 0,
      leavesTo: young.standsAs.height * larger,
    };
    if (!standingRoom.hasRoomFor(asStanding)) continue;
    standingRoom.take(asStanding);
    spots.push({
      x,
      z,
      ground: height,
      isByLagoon: false,
      isAway: false,
      isLeftOut: false,
      leansFrom: null,
    });
  }
  return spots;
}
