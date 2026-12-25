import { within, type Random, type Range } from '../../core/random';
import type { GroundHeight, Landmarks, Point } from '../../world/landmarks';
import { ANY_DIRECTION, mustFindPlace, squareAround, type Place } from '../../world/placing';
import { fishConfig } from './fish-config';

// Where the goatfish are: schools that mill about one spot of the lagoon's sand, the first of them by the pier, and
// small parties that travel wide loops.

export interface GoatfishSchoolsDependencies {
  random: Random;
  groundHeight: GroundHeight;
  /** The middle of the home islet. */
  home: Point;
  pier: Landmarks['pier'];
}

/** A school's middle travels a loop round a spot; its fish circle the middle. */
export interface School {
  x: number;
  z: number;
  reachX: number;
  reachZ: number;
  paceX: number;
  paceZ: number;
  phaseX: number;
  phaseZ: number;
  /** Fish turn back towards the school's spot over ground lower than this. */
  deepestGround: number;
}

export interface Goatfish {
  school: School;
  phase: number;
  /** How far from the middle of the school it circles. */
  circle: number;
  /** Radians a second round that circle; the sign is which way round. */
  pace: number;
  /** Its own multiple of that pace. */
  paceVariation: number;
  length: number;
}

const config = fishConfig.goatfish;
const { homeSchools, roamingParties, byThePier } = config;
const POINTS_TRIED_ON_LOOP = 60;

function isBetween(height: number, [lowest, highest]: Range): boolean {
  return height > lowest && height < highest;
}

/** A school that mills about a spot; `index` sets it out of step with the others. */
function homeSchool({ x, z }: Point, index: number): School {
  return {
    x,
    z,
    reachX: homeSchools.wander,
    reachZ: homeSchools.wander,
    paceX: homeSchools.wanderPaceX,
    paceZ: homeSchools.wanderPaceZ,
    phaseX: index * 2,
    phaseZ: index,
    deepestGround: homeSchools.deepestGround,
  };
}

function loopStaysInWater(party: School, groundHeight: GroundHeight): boolean {
  for (let i = 0; i < POINTS_TRIED_ON_LOOP; i++) {
    const height = groundHeight(
      party.x + party.reachX * Math.sin(i * 0.31 + party.phaseX),
      party.z + party.reachZ * Math.cos(i * 0.23 + party.phaseZ),
    );
    if (!isBetween(height, roamingParties.loopGround)) return false;
  }
  return true;
}

/** A party whose loop is as wide as stays in water all the way round. If none does, the narrowest stands. */
function roamingParty({ x, z }: Point, random: Random, groundHeight: GroundHeight): School {
  const { widestLoop, narrowestLoop, narrowingStep, deepestGround } = roamingParties;
  const party: School = {
    x,
    z,
    reachX: 0,
    reachZ: 0,
    paceX: 0,
    paceZ: 0,
    phaseX: 0,
    phaseZ: 0,
    deepestGround,
  };
  for (let width: number = widestLoop; width > narrowestLoop; width *= narrowingStep) {
    party.reachX = width * within(random, roamingParties.loopShare);
    party.reachZ = width * within(random, roamingParties.loopShare);
    party.paceX = within(random, roamingParties.speed) / Math.max(party.reachX, party.reachZ);
    party.paceZ = party.paceX * within(random, roamingParties.crossPaceShare);
    party.phaseX = within(random, ANY_DIRECTION);
    party.phaseZ = within(random, ANY_DIRECTION);
    if (loopStaysInWater(party, groundHeight)) break;
  }
  return party;
}

/** Every goatfish there is, each in its school. */
export function createGoatfishSchools({
  random,
  groundHeight,
  home,
  pier,
}: GoatfishSchoolsDependencies): Goatfish[] {
  const placeByThePier = mustFindPlace(
    'the school of fish by the pier',
    random,
    groundHeight,
    {
      x: [pier.x - byThePier.toEachSide, pier.x + byThePier.toEachSide],
      z: [
        pier.z0 + pier.length * byThePier.fromShareOfLength,
        pier.z0 + pier.length + byThePier.pastTheEnd,
      ],
    },
    byThePier.tries,
    (height) => isBetween(height, byThePier.ground),
  );
  const placeToSettle = (reachFromHome: number): Place =>
    mustFindPlace(
      'a school of fish',
      random,
      groundHeight,
      squareAround(home, reachFromHome),
      config.settlingTries,
      (height) => isBetween(height, config.settlingGround),
    );

  const fish: Goatfish[] = [];
  function fill(
    school: School,
    { fishInEach, circle }: { fishInEach: number; circle: Range },
  ): void {
    for (let i = 0; i < fishInEach; i++) {
      fish.push({
        school,
        phase: within(random, ANY_DIRECTION),
        circle: within(random, circle),
        pace: within(random, config.circlingPace) * (random() < 0.5 ? 1 : -1),
        length: within(random, config.length),
        paceVariation: within(random, config.paceVariation),
      });
    }
  }
  for (let index = 0; index < homeSchools.count; index++) {
    const place = index === 0 ? placeByThePier : placeToSettle(homeSchools.reachFromHome);
    fill(homeSchool(place, index), homeSchools);
  }
  for (let party = 0; party < roamingParties.count; party++) {
    const place = placeToSettle(roamingParties.reachFromHome);
    fill(roamingParty(place, random, groundHeight), roamingParties);
  }
  return fish;
}
