import { Vector3, type Scene } from 'three';
import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { within, type Random } from '../../core/random';
import type { CoralHead } from '../../world/reef/coral-heads';
import { partRoundTheEye, type Eye } from '../part-round-the-eye';
import { yawAlong } from '../yaw-along';
import { BUTTERFLYFISH } from './butterflyfish';
import { fishConfig } from './fish-config';
import { createFishInSight } from './fish-in-sight';

// Butterflyfish, in ones and twos round the coral heads: every head but the smallest may have some,
// and the great ones have a pair.

export interface ButterflyfishDependencies {
  scene: Scene;
  random: Random;
  /** The coral heads they school round. */
  heads: readonly CoralHead[];
}

export interface Butterflyfish {
  /**
   * `time` is the clock the waves run by. Only the fish of heads near the eye are drawn;
   * `seenWithin` is how far off a fish can be made out from where it is.
   */
  update(time: number, eye: Eye, seenWithin: number, isEyeAboveSea: boolean): void;
}

interface OneFish {
  head: CoralHead;
  /** Where round its head it starts, and how far out it circles. */
  startsAt: number;
  circle: number;
  height: number;
  /** Radians a second round the head; the sign is which way. */
  pace: number;
  phase: number;
  length: number;
}

const config = fishConfig.butterflyfish;
const { smallestHead, highest } = fishConfig.roundCorals;
// A fish is drawn pointing at where it will be this much later.
const SECONDS_AHEAD = 0.1;

export function createButterflyfish({
  scene,
  random,
  heads,
}: ButterflyfishDependencies): Butterflyfish {
  const fish: OneFish[] = [];
  for (const head of heads) {
    if (head.radius <= smallestHead) continue;

    const isGreat = head.radius > config.pairRoundHeadsOver;
    const count = isGreat ? 2 : random() < config.shareOfHeadsWithOne ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const startsAt = random() * FULL_TURN;
      const circle = within(random, config.circle) * head.radius;
      const height = head.floor + head.height * within(random, config.upTheHead);
      const pace =
        (within(random, config.speed) * (random() < 0.5 ? 1 : -1)) / Math.max(1, head.radius * 0.3);
      const phase = random() * FULL_TURN;
      const length = within(random, config.length);
      fish.push({ head, startsAt, circle, height, pace, phase, length });
    }
  }

  const inSight = createFishInSight(
    scene,
    'butterflyfish',
    BUTTERFLYFISH,
    Math.max(1, fish.length),
  );
  const place = new Vector3();
  const ahead = new Vector3();

  // Circling its coral head, now faster now slower (never backwards: the sway is kept smaller
  // than its steady speed), drifting in and out and up and down.
  function findPlace(one: OneFish, time: number, found: Vector3): void {
    const angle =
      one.startsAt + one.pace * (time + (0.55 / 0.7) * Math.sin(time * 0.7 + one.phase));
    const circle = one.circle * (1 + 0.08 * Math.sin(time * 0.37 + one.phase * 2));
    found.set(
      one.head.x + Math.cos(angle) * circle,
      Math.min(highest, one.height + 0.1 * Math.sin(time * 0.9 + one.phase)),
      one.head.z + Math.sin(angle) * circle,
    );
  }

  return {
    update(time, eye, seenWithin, isEyeAboveSea) {
      inSight.begin(time, isEyeAboveSea);
      const drawnWithin = Math.min(config.shownWithin, seenWithin);
      for (const one of fish) {
        const { head, phase } = one;
        if (lengthOfSides(head.x - eye.x, head.z - eye.z) > drawnWithin) continue;

        findPlace(one, time, place);
        findPlace(one, time + SECONDS_AHEAD, ahead);
        // Its nose along the way it is actually moving, its body wagging as it swims.
        ahead.sub(place);
        const alongTheFloor = lengthOfSides(ahead.x, ahead.z);
        const yaw = yawAlong(ahead.x, ahead.z) + 0.05 * Math.sin(time * (7 + phase) + phase);
        const pitch = Math.atan2(ahead.y, Math.max(alongTheFloor, 1e-4)) * 0.8;
        partRoundTheEye(eye, place, config.partsRound);
        place.y = Math.min(highest, place.y);
        inSight.put(place, yaw, pitch, one.length);
      }
      inSight.end();
    },
  };
}
