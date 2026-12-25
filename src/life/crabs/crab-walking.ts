import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { within, type Random } from '../../core/random';
import type { GroundHeight, Point } from '../../world/landmarks';
import { ANY_DIRECTION } from '../../world/placing';
import { crabsConfig as config } from './crabs-config';

// How a crab goes about the sand: it scuttles a little way and rests, and runs from the player.

export interface WalkingCrab {
  x: number;
  z: number;
  /** The direction it last went, as a step of length one. */
  goingX: number;
  goingZ: number;
  isScuttling: boolean;
  /** Seconds until it next stops or starts. */
  secondsToChange: number;
  /** How fast it goes now (m/s). */
  speed: number;
}

// A crab that cannot go the way it means to tries a little to each side, then further round.
const TURNS_TRIED = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, FULL_TURN / 2];
const [lowestWalkable, highestWalkable] = config.walkableGround;

/** Has it stop when it has gone long enough, or set out again some other way; returns the way it means to go. */
function changeItsMind(crab: WalkingCrab, dt: number, random: Random): number {
  let direction = Math.atan2(crab.goingZ, crab.goingX);
  crab.secondsToChange -= dt;
  if (crab.secondsToChange < 0) {
    crab.isScuttling = !crab.isScuttling;
    crab.secondsToChange = within(
      random,
      crab.isScuttling ? config.scuttleSeconds : config.restSeconds,
    );
    if (crab.isScuttling) direction = within(random, ANY_DIRECTION);
  }
  return direction;
}

/** Moves the crab on by a frame. */
export function walkOn(
  crab: WalkingCrab,
  player: Point,
  dt: number,
  groundHeight: GroundHeight,
  random: Random,
): void {
  const fromPlayerX = crab.x - player.x;
  const fromPlayerZ = crab.z - player.z;
  const isFleeing = lengthOfSides(fromPlayerX, fromPlayerZ) < config.fleeWithin;
  if (isFleeing) crab.isScuttling = true;
  const direction = isFleeing
    ? Math.atan2(fromPlayerZ, fromPlayerX)
    : changeItsMind(crab, dt, random);
  const fullSpeed = isFleeing ? config.fleeSpeed : config.scuttleSpeed;
  const meansToGo = crab.isScuttling ? fullSpeed : 0;
  crab.speed += (meansToGo - crab.speed) * Math.min(1, dt * config.quickens);
  if (!crab.isScuttling) return;

  for (const turn of TURNS_TRIED) {
    const goingX = Math.cos(direction + turn);
    const goingZ = Math.sin(direction + turn);
    const x = crab.x + goingX * crab.speed * dt;
    const z = crab.z + goingZ * crab.speed * dt;
    const ground = groundHeight(x, z);
    if (ground > lowestWalkable && ground < highestWalkable) {
      crab.x = x;
      crab.z = z;
      crab.goingX = goingX;
      crab.goingZ = goingZ;
      return;
    }
    // Only a crab running from the player looks for a way round.
    if (!isFleeing) {
      crab.secondsToChange = within(random, config.restWhenBlockedSeconds);
      crab.isScuttling = false;
      return;
    }
  }
}
