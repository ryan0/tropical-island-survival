import { clamp, FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import { yawAlong } from '../yaw-along';
import { along, type Way } from './flown-way';
import { findAttitude, holdWings, type Attitude, type Flight } from './sea-bird-flight';
import type { Roost } from './sea-bird-roost';
import { seaBirdsConfig } from './sea-birds-config';

// A sea bird goes home as the light goes: it flies its figure on to where its way in leaves it, sits on its perch
// through the night, and as the light comes back leaps in time to meet its figure at the end of its way out. So
// it is never anywhere it did not fly to.

const config = seaBirdsConfig.roost;
/** Which way a bird flies is read over this share of its way. */
const SHARE_ON = 0.01;

/** Whether a bird is, or is going, home, and when it set out or will. */
export interface Whereabouts {
  isHome: boolean;
  setsOutAt: number;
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

/**
 * Fills in how the bird sits on its perch, `sitsFor` seconds after it landed or before it leaps: its wings are folded
 * once it has landed and opened before it leaps, and meanwhile it turns about, to face the way it will go.
 */
function sit(
  roost: Roost,
  flight: Flight,
  time: number,
  hasLanded: boolean,
  sitsFor: number,
  attitude: Attitude,
): void {
  holdWings(flight, time, config.beatsAtPerch, attitude);
  const { perch, yawIn, yawOut } = roost;
  const folded = smoothstep(0, config.foldsIn, sitsFor);
  const turned = hasLanded ? smoothstep(config.foldsIn, config.turnedAfter, sitsFor) : 1;
  const turnsBy = Math.atan2(Math.sin(yawOut - yawIn), Math.cos(yawOut - yawIn));
  [attitude.x, attitude.y, attitude.z] = perch;
  attitude.height = attitude.y;
  attitude.yaw = yawIn + turnsBy * turned;
  attitude.pitch = mix(config.flare, config.sits, folded);
  attitude.bank = 0;
  attitude.folded = folded;
}

/** Fills in how the bird flies one of its two ways, `gone` seconds after it set out. */
function flyWay(way: Way, flight: Flight, time: number, gone: number, attitude: Attitude): void {
  const share = clamp(gone / way.seconds, 0, 1);
  const next = Math.min(1, share + SHARE_ON);
  const before = next - SHARE_ON;
  const seconds = SHARE_ON * way.seconds;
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
    sit(roost, flight, time, isHome, isHome ? gone - way.seconds : -gone, attitude);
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
