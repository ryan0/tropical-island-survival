import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { yawAlong } from '../yaw-along';
import { along, type Way } from './flown-way';
import { seaBirdsConfig } from './sea-birds-config';
import { createAttitude, findAttitude, type Flight, type FlightRoom } from './sea-bird-flight';

// Where a sea bird spends the night: by the heart of a palm, among the feet of its fronds. Its ways there and back
// are two curves, chosen at start-up for each bird: it turns off its figure at a point from which the palm lies
// ahead, and leaps from its perch to meet the figure where that leads away from the palm. When it flies them is
// sea-bird-homing.ts.

const config = seaBirdsConfig.roost;
/** Points of the figure tried as the one it turns off at, and points of the way in that are asked for leaves. */
const TURNS_TRIED = 40;
const POINTS_ASKED = 6;
/** The share of the way, from the figure, that should be clear of leaves: the rest is the palm's own. */
const CLEAR_FOR = 0.75;
/** What a metre of leaves in the way counts for, in metres of a longer way. */
const LEAVES_COUNT = 12;
/** How fast a bird flies is read from where it is so long after (s). */
const SPEED_OVER = 0.01;
/** Turned by this from one to the next, no two of a few directions are close (radians). */
const GOLDEN_ANGLE = 2.4;

/** A way that was tried between a point of the figure, at an angle round it, and a palm. */
interface Tried {
  way: Way;
  cost: number;
  angle: number;
  heart: Triple;
}

export interface Roost {
  /** The palm's heart it roosts by. */
  heart: Triple;
  perch: Triple;
  /** Which way it faces as it lands on its perch, and as it leaves it. */
  yawIn: number;
  yawOut: number;
  wayIn: Way;
  wayOut: Way;
  /** The angles round its figure at which it turns off, and at which it comes back to it. */
  turnsOffAt: number;
  comesBackAt: number;
  /** It is on its perch while there is less daylight than this. */
  belowDaylight: number;
}

/** A point of the figure: the angle round it, where the bird is there, and how fast it goes (m/s). */
interface Turn {
  angle: number;
  place: Triple;
  speed: Triple;
}

function atTurn(flight: Flight, angle: number): Omit<Turn, 'angle'> {
  const time = (angle - flight.phase) / flight.pace;
  const now = createAttitude();
  const soon = createAttitude();
  findAttitude(flight, time, now);
  findAttitude(flight, time + SPEED_OVER, soon);
  return {
    place: [now.x, now.height, now.z],
    speed: [
      (soon.x - now.x) / SPEED_OVER,
      (soon.height - now.height) / SPEED_OVER,
      (soon.z - now.z) / SPEED_OVER,
    ],
  };
}

function perchBy([x, y, z]: Triple, side: number): Triple {
  const { besideHeart, aboveHeart } = config;
  return [x + Math.cos(side) * besideHeart, y + aboveHeart, z + Math.sin(side) * besideHeart];
}

/** How deep in leaves a bird would be on this way, in metres, summed over the points of it that are asked. */
function leavesInTheWay(way: Way, isIn: boolean, room: FlightRoom): number {
  let deep = 0;
  for (let i = 1; i < POINTS_ASKED; i++) {
    const fromFigure = (CLEAR_FOR * i) / POINTS_ASKED;
    const share = isIn ? fromFigure : 1 - fromFigure;
    const [x, z] = [along(way, 0, share), along(way, 2, share)];
    const leaves = room.standingRoom.leavesOver(x, z, 0.5);
    const into = room.groundHeight(x, z) + leaves - along(way, 1, share);
    if (leaves > 0 && into > 0) deep += into;
  }
  return deep;
}

/** `order` is the bird's among all the birds: each has another side of the heart than those before it. */
export function createRoost(
  order: number,
  flight: Flight,
  hearts: readonly Triple[],
  room: FlightRoom,
  random: Random,
): Roost {
  const side = order * GOLDEN_ANGLE;
  const { landsAt, leapsAt } = config;
  const turns = Array.from({ length: TURNS_TRIED }, (_, i) => {
    const angle = (i / TURNS_TRIED) * FULL_TURN;
    return { angle, ...atTurn(flight, angle) };
  });

  /** The way between a point of the figure and a palm's heart, and how good it is: the less the better. */
  function wayBetween(heart: Triple, { angle, place, speed }: Turn, isIn: boolean): Tried | null {
    const perch = perchBy(heart, side);
    const apart = lengthOfSides(perch[0] - place[0], perch[2] - place[2]);
    if (apart < config.fromFigure[0] || apart > config.fromFigure[1]) return null;
    // (the way it goes, level)
    const goes = isIn ? 1 / apart : -1 / apart;
    const [aheadX, aheadZ] = [(perch[0] - place[0]) * goes, (perch[2] - place[2]) * goes];
    const seconds = apart / config.metresASecond;
    const way: Way = isIn
      ? {
          seconds,
          from: place,
          leaves: speed,
          to: perch,
          arrives: [aheadX * landsAt, -landsAt, aheadZ * landsAt],
        }
      : {
          seconds: seconds * config.longerOut,
          from: perch,
          leaves: [aheadX * leapsAt, leapsAt, aheadZ * leapsAt],
          to: place,
          arrives: speed,
        };
    // (its figure should lead that way too: a bird does not turn back over its shoulder)
    const turnsBy = 1 - (speed[0] * aheadX + speed[2] * aheadZ) / lengthOfSides(speed[0], speed[2]);
    const cost =
      apart + config.turningCounts * turnsBy + LEAVES_COUNT * leavesInTheWay(way, isIn, room);
    return { way, cost, angle, heart };
  }

  function bestWay(heart: Triple, isIn: boolean): Tried | null {
    let best: Tried | null = null;
    for (const turn of turns) {
      const tried = wayBetween(heart, turn, isIn);
      if (tried !== null && (best === null || tried.cost < best.cost)) best = tried;
    }
    return best;
  }

  let wayIn: Tried | null = null;
  let wayOut: Tried | null = null;
  let leastCost = Infinity;
  for (const heart of hearts) {
    const [x, y, z] = heart;
    const fromFigure = lengthOfSides(x - flight.centreX, z - flight.centreZ);
    if (y < config.lowestHeart || fromFigure > flight.reachX + config.fromFigure[1]) continue;
    const [inTo, outOf] = [bestWay(heart, true), bestWay(heart, false)];
    if (inTo === null || outOf === null || inTo.cost + outOf.cost >= leastCost) continue;
    [wayIn, wayOut] = [inTo, outOf];
    leastCost = inTo.cost + outOf.cost;
  }
  if (wayIn === null || wayOut === null) {
    throw new Error('no palm found for a sea bird to roost in');
  }
  return {
    heart: wayIn.heart,
    perch: wayIn.way.to,
    yawIn: yawAlong(wayIn.way.arrives[0], wayIn.way.arrives[2]),
    yawOut: yawAlong(wayOut.way.leaves[0], wayOut.way.leaves[2]),
    wayIn: wayIn.way,
    wayOut: wayOut.way,
    turnsOffAt: wayIn.angle,
    comesBackAt: wayOut.angle,
    belowDaylight: within(random, config.belowDaylight),
  };
}
