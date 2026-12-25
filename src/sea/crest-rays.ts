import { FULL_TURN, smoothstep, wrap } from '../core/maths';
import { breakerConfig, type CrestsOfBreak } from './breaker-config';

// The main swell looked at along rays: straight lines in to the atoll's centre, one for each of the
// directions the crest picture has across (crest-picture.ts). Along most of them the swell arrives
// later and later on the way in, and at any moment has one crest. Along some it does not: it comes
// round a mound or round the lee of the atoll from both sides. There the breaker's own mesh has no
// crest to follow, and so no wave throws a lip.

const { directions, followedFrom, lookedForEvery } = breakerConfig.crestPicture;
// A swell whose arrival runs back by more than this many seconds, somewhere along a ray, has no one crest there.
const RUNS_BACK = 0.02;

/** Steps along a ray, from the furthest the crest is looked for outside the line the waves break on, inwards. */
export function stepsAlongRay({ lookedFor }: CrestsOfBreak): number {
  return Math.round((lookedFor.from + lookedFor.to) / lookedForEvery);
}

export type ArrivalAt = (x: number, z: number) => number;
export type BreakLineFromCentre = (direction: number) => number;

/** The direction of a ray, as the island's shape counts directions. */
export function directionOfRay(ray: number): number {
  return ((ray + 0.5) / directions - 0.5) * FULL_TURN;
}

/**
 * Writes into `sinceLine`, for each step along the ray in a direction, how many seconds after it crosses
 * the line its waves break on the main swell gets there, and says whether it has one crest all the way.
 */
export function followAlongRay(
  arrivalAt: ArrivalAt,
  direction: number,
  line: number,
  crests: CrestsOfBreak,
  sinceLine: Float32Array,
): boolean {
  const { secondsBefore, steadyFor, lookedFor } = crests;
  const outX = Math.cos(direction);
  const outZ = Math.sin(direction);
  const arrivalAtLine = arrivalAt(outX * line, outZ * line);
  let latest = -Infinity;
  let hasOneCrest = true;
  const steps = stepsAlongRay(crests);
  for (let step = 0; step <= steps; step++) {
    const fromCentre = line + lookedFor.from - step * lookedForEvery;
    const since = arrivalAt(outX * fromCentre, outZ * fromCentre) - arrivalAtLine;
    // (Further in, among the gardens' mounds, it may run back: the breaker's mesh has let go by then.)
    const mustBeSteady = latest > -secondsBefore && latest < steadyFor;
    if (mustBeSteady && since < latest - RUNS_BACK) hasOneCrest = false;
    latest = Math.max(latest, since);
    sinceLine[step] = latest;
  }
  return hasOneCrest;
}

/**
 * How well the breaker's mesh can follow the main swell's crest along each ray, 0 to 1: it lets go by
 * degrees on the way to a ray along which there is no one crest (`breakerConfig.crestPicture.followedFrom`).
 */
export function howWellFollowed(
  arrivalAt: ArrivalAt,
  breakLineFromCentre: BreakLineFromCentre,
  crests: CrestsOfBreak,
): Float32Array {
  const sinceLine = new Float32Array(stepsAlongRay(crests) + 1);
  const raysToLost = new Float32Array(directions).fill(directions);
  for (let ray = 0; ray < directions; ray++) {
    const direction = directionOfRay(ray);
    const line = breakLineFromCentre(direction);
    if (!followAlongRay(arrivalAt, direction, line, crests, sinceLine)) {
      raysToLost[ray] = 0;
    }
  }
  // How many rays off the nearest lost one is: counted once each way round, and twice round, for the
  // nearest may lie across the join.
  for (let step = 1; step < 2 * directions; step++) {
    const forwards = step % directions;
    const backwards = directions - 1 - forwards;
    raysToLost[forwards] = Math.min(
      raysToLost[forwards],
      raysToLost[wrap(forwards - 1, directions)] + 1,
    );
    raysToLost[backwards] = Math.min(
      raysToLost[backwards],
      raysToLost[wrap(backwards + 1, directions)] + 1,
    );
  }
  const [begins, whole] = followedFrom;
  return raysToLost.map((rays) => smoothstep(begins, whole, (rays / directions) * FULL_TURN));
}
