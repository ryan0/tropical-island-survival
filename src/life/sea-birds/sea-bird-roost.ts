import { clamp, FULL_TURN, lengthOfSides, mix, smoothstep, type Triple } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { yawAlong } from '../yaw-along';
import { seaBirdsConfig } from './sea-birds-config';
import {
  createAttitude,
  findAttitude,
  holdWings,
  type Attitude,
  type Flight,
  type FlightRoom,
} from './sea-bird-flight';

// Where a sea bird spends the night: by the heart of a palm, among the feet of its fronds. As the
// light goes it flies its figure on to a point from which the palm lies ahead and turns off there, and
// as the light comes back it leaps from its perch in time to meet its figure where that leads away
// from the palm. So its ways in and out are two curves, known at start-up, and it is never anywhere
// it did not fly to.

const config = seaBirdsConfig.roost;
/** Points of the figure tried as the one it turns off at, and points of the way in that are asked for leaves. */
const TURNS_TRIED = 40;
const POINTS_ASKED = 6;
/** The share of the way, from the figure, that should be clear of leaves: the rest is the palm's own. */
const CLEAR_FOR = 0.75;
/** What a metre of leaves in the way counts for, in metres of a longer way. */
const LEAVES_COUNT = 12;
const SLOPE_OVER = 0.01;
/** Turned by this from one to the next, no two of a few directions are close (radians). */
const GOLDEN_ANGLE = 2.4;

/** A curve flown from one place and speed to another. */
interface Way {
  seconds: number;
  from: Triple;
  leaves: Triple;
  to: Triple;
  arrives: Triple;
}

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

/** Whether a bird is, or is going, home, and when it set out or will. */
export interface Whereabouts {
  isHome: boolean;
  setsOutAt: number;
}

const flying = createAttitude();
const soon = createAttitude();

/** A point of the figure: the angle round it, where the bird is there, and how fast it goes (m/s). */
interface Turn {
  angle: number;
  place: Triple;
  speed: Triple;
}

function atTurn(flight: Flight, angle: number): Omit<Turn, 'angle'> {
  const time = (angle - flight.phase) / flight.pace;
  findAttitude(flight, time, flying);
  findAttitude(flight, time + SLOPE_OVER, soon);
  return {
    place: [flying.x, flying.height, flying.z],
    speed: [
      (soon.x - flying.x) / SLOPE_OVER,
      (soon.height - flying.height) / SLOPE_OVER,
      (soon.z - flying.z) / SLOPE_OVER,
    ],
  };
}

function along(way: Way, axis: 0 | 1 | 2, share: number): number {
  const squared = share * share;
  const cubed = squared * share;
  return (
    way.from[axis] * (2 * cubed - 3 * squared + 1) +
    way.leaves[axis] * way.seconds * (cubed - 2 * squared + share) +
    way.to[axis] * (3 * squared - 2 * cubed) +
    way.arrives[axis] * way.seconds * (cubed - squared)
  );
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
    const perch: Triple = [
      heart[0] + Math.cos(side) * config.besideHeart,
      heart[1] + config.aboveHeart,
      heart[2] + Math.sin(side) * config.besideHeart,
    ];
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
    let cost = apart + config.turningCounts * turnsBy;
    for (let i = 1; i < POINTS_ASKED; i++) {
      const fromFigure = (CLEAR_FOR * i) / POINTS_ASKED;
      const share = isIn ? fromFigure : 1 - fromFigure;
      const [x, z] = [along(way, 0, share), along(way, 2, share)];
      const leaves = room.standingRoom.leavesOver(x, z, 0.5);
      const into = room.groundHeight(x, z) + leaves - along(way, 1, share);
      if (leaves > 0 && into > 0) cost += LEAVES_COUNT * into;
    }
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

/** When the bird is next at an angle round its figure, from a time on. */
function nextAt({ pace, phase }: Flight, angle: number, from: number): number {
  const stillToGo = (angle - phase - pace * from) * Math.sign(pace);
  const round = ((stillToGo % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return from + round / Math.abs(pace);
}

/** Has a bird set out for home or for the sea once the light says so and it is done with the journey before. */
export function followTheLight(
  bird: Whereabouts,
  flight: Flight,
  roost: Roost,
  time: number,
  daylight: number,
): void {
  const shouldBeHome = daylight < roost.belowDaylight;
  const { wayIn, wayOut, turnsOffAt, comesBackAt } = roost;
  const journey = bird.isHome ? wayIn : wayOut;
  if (
    shouldBeHome === bird.isHome ||
    time < bird.setsOutAt + journey.seconds + config.turnedAfter
  ) {
    return;
  }
  bird.isHome = shouldBeHome;
  bird.setsOutAt = shouldBeHome
    ? nextAt(flight, turnsOffAt, time)
    : nextAt(flight, comesBackAt, time + config.foldsIn + wayOut.seconds) - wayOut.seconds;
}

/** For a time of day that was jumped to: the bird is where it would be by then. */
export function settle(bird: Whereabouts, roost: Roost, daylight: number): void {
  bird.isHome = daylight < roost.belowDaylight;
  bird.setsOutAt = -Infinity;
}

function sit(roost: Roost, folded: number, yaw: number, attitude: Attitude): void {
  [attitude.x, attitude.y, attitude.z] = roost.perch;
  attitude.height = attitude.y;
  attitude.yaw = yaw;
  attitude.pitch = mix(config.flare, config.sits, folded);
  attitude.bank = 0;
  attitude.folded = folded;
}

/** Fills in how the bird flies one of its two ways, `gone` seconds after it set out. */
function flyWay(way: Way, flight: Flight, time: number, gone: number, attitude: Attitude): void {
  const share = clamp(gone / way.seconds, 0, 1);
  const next = Math.min(1, share + SLOPE_OVER);
  const before = next - SLOPE_OVER;
  const seconds = SLOPE_OVER * way.seconds;
  const speedX = (along(way, 0, next) - along(way, 0, before)) / seconds;
  const speedY = (along(way, 1, next) - along(way, 1, before)) / seconds;
  const speedZ = (along(way, 2, next) - along(way, 2, before)) / seconds;
  const climbs = clamp(speedY / Math.max(lengthOfSides(speedX, speedZ), 0.5), -1, 1);
  attitude.x = along(way, 0, share);
  attitude.height = along(way, 1, share);
  attitude.z = along(way, 2, share);
  attitude.yaw = yawAlong(speedX, speedZ);
  holdWings(flight, time, climbs, attitude);
}

/** Fills in where a bird is at a time and how it holds itself, at home, on its way or on its figure. */
export function findBird(
  bird: Whereabouts,
  flight: Flight,
  roost: Roost,
  time: number,
  attitude: Attitude,
): void {
  const { isHome, setsOutAt } = bird;
  const gone = time - setsOutAt;
  const way = isHome ? roost.wayIn : roost.wayOut;
  const isOnFigure = isHome ? gone < 0 : gone >= way.seconds;
  if (isOnFigure) {
    findAttitude(flight, time, attitude);
    return;
  }
  const isOnPerch = isHome ? gone >= way.seconds : gone < 0;
  if (isOnPerch) {
    // (its wings are folded after it has landed, and opened before it leaps)
    const sitsFor = isHome ? gone - way.seconds : -gone;
    holdWings(flight, time, config.beatsAtPerch, attitude);
    // (and it turns about, to face the way it will go)
    const turned = isHome ? smoothstep(config.foldsIn, config.turnedAfter, sitsFor) : 1;
    const turnsBy = Math.atan2(
      Math.sin(roost.yawOut - roost.yawIn),
      Math.cos(roost.yawOut - roost.yawIn),
    );
    sit(roost, smoothstep(0, config.foldsIn, sitsFor), roost.yawIn + turnsBy * turned, attitude);
    return;
  }
  // The turn it was in as it left its figure, or will be in as it comes to it, goes out of its wings by degrees.
  const fromFigure = isHome ? gone : way.seconds - gone;
  findAttitude(flight, isHome ? setsOutAt : setsOutAt + way.seconds, attitude);
  const bank = attitude.bank * (1 - smoothstep(0, config.levelsIn, fromFigure));
  flyWay(way, flight, time, gone, attitude);
  attitude.bank += bank;
  // Close to its perch it stands on its tail and beats hard.
  const fromPerch = isHome ? way.seconds - gone : gone;
  const flares = 1 - smoothstep(0, config.flaresFor, fromPerch);
  attitude.pitch = mix(attitude.pitch, config.flare, flares);
}
