import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Scene } from 'three';
import { FULL_TURN, lengthOfSides } from '../core/maths';
import type { Random } from '../core/random';
import type { Point } from '../world/landmarks';
import type { CoralHead } from '../world/reef/reef-layout';
import { staysUnderTheSea } from '../sea/under-water-picture';
import { fishKinds } from './fish-kinds';
import { createFishModel } from './fish-model';
import { lifeConfig } from './life-config';

// Reef fish: small blue-green chromis in loose clouds over the bigger heads, butterflyfish in
// ones and twos. Every head but the smallest has its fish, and the bigger heads have more.

export interface ReefFishDependencies {
  scene: Scene;
  random: Random;
  /** The coral heads they school round. */
  heads: readonly CoralHead[];
}

export interface ReefFish {
  /**
   * `time` is the clock the waves run by. Only the fish of heads near the viewer are drawn;
   * `seenWithin` is how far off a fish can be made out from where the viewer is.
   */
  update(time: number, viewer: Point, seenWithin: number, isEyeAboveSea: boolean): void;
}

interface OneFish {
  isSmall: boolean;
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

const config = lifeConfig.reefFish;
// A fish is drawn pointing at where it will be this much later.
const SECONDS_AHEAD = 0.1;

export function createReefFish({ scene, random, heads }: ReefFishDependencies): ReefFish {
  const fish: OneFish[] = [];
  let smallCount = 0;
  let largeCount = 0;
  for (const head of heads) {
    if (head.radius <= config.smallestHead) continue;

    const smallOnes = Math.round(2 + head.radius * 1.1);
    const largeOnes = head.radius > 3.2 ? 2 : random() < 0.5 ? 1 : 0;
    for (let i = 0; i < smallOnes + largeOnes; i++) {
      const isSmall = i < smallOnes;
      // Round the outside of the head, clear of the coral on top.
      const startsAt = random() * FULL_TURN;
      const circle = (isSmall ? 1.08 + random() * 0.45 : 1.15 + random() * 0.3) * head.radius;
      const height =
        head.floor + head.height * (isSmall ? 0.55 + random() * 0.6 : 0.3 + random() * 0.5);
      const pace =
        ((0.16 + random() * 0.2) * (random() < 0.5 ? 1 : -1)) / Math.max(1, head.radius * 0.3);
      const phase = random() * FULL_TURN;
      const length = isSmall ? 0.08 + random() * 0.04 : 0.13 + random() * 0.04;
      fish.push({ isSmall, head, startsAt, circle, height, pace, phase, length });
      if (isSmall) smallCount++;
      else largeCount++;
    }
  }

  const chromis = createFishModel(fishKinds.chromis);
  const butterflyfish = createFishModel(fishKinds.butterflyfish);
  const small = new InstancedMesh(chromis.shape, chromis.material, Math.max(1, smallCount));
  const large = new InstancedMesh(
    butterflyfish.shape,
    butterflyfish.material,
    Math.max(1, largeCount),
  );
  small.name = 'chromis';
  large.name = 'butterflyfish';
  for (const mesh of [small, large]) {
    // Only the first `count` places of each are drawn, and those are wherever the fish are.
    mesh.frustumCulled = false;
    staysUnderTheSea(mesh);
    scene.add(mesh);
  }

  const matrix = new Matrix4();
  const facing = new Quaternion();
  const scale = new Vector3();
  const position = new Vector3();
  const ahead = new Vector3();
  const heading = new Euler(0, 0, 0, 'YZX');

  // Circling its coral head, now faster now slower (never backwards: the sway is kept smaller
  // than its steady speed), drifting in and out and up and down.
  function findPlace(one: OneFish, time: number, place: Vector3): void {
    const angle =
      one.startsAt + one.pace * (time + (0.55 / 0.7) * Math.sin(time * 0.7 + one.phase));
    const circle = one.circle * (1 + 0.08 * Math.sin(time * 0.37 + one.phase * 2));
    place.set(
      one.head.x + Math.cos(angle) * circle,
      Math.min(config.highest, one.height + 0.1 * Math.sin(time * 0.9 + one.phase)),
      one.head.z + Math.sin(angle) * circle,
    );
  }

  return {
    update(time, viewer, seenWithin, isEyeAboveSea) {
      // Each mesh's first places are filled afresh with the fish near enough to be drawn.
      let smallShown = 0;
      let largeShown = 0;
      chromis.swimming.value = time;
      butterflyfish.swimming.value = time;
      small.geometry = isEyeAboveSea ? chromis.shapeFromAbove : chromis.shape;
      large.geometry = isEyeAboveSea ? butterflyfish.shapeFromAbove : butterflyfish.shape;
      const within = Math.min(config.shownWithin, seenWithin);
      for (const one of fish) {
        const fromViewer = lengthOfSides(one.head.x - viewer.x, one.head.z - viewer.z);
        if (fromViewer > within) continue;

        findPlace(one, time, position);
        findPlace(one, time + SECONDS_AHEAD, ahead);
        const dx = ahead.x - position.x;
        const dy = ahead.y - position.y;
        const dz = ahead.z - position.z;
        const alongTheFloor = lengthOfSides(dx, dz);
        // Its nose along the way it is actually moving, its body wagging as it swims.
        // (A turn about the upright axis carries the nose, +x, to (cos, 0, -sin).)
        heading.set(
          0,
          Math.atan2(-dz, dx) + 0.05 * Math.sin(time * (7 + one.phase) + one.phase),
          Math.atan2(dy, Math.max(alongTheFloor, 1e-4)) * 0.8,
        );
        facing.setFromEuler(heading);
        matrix.compose(position, facing, scale.set(one.length, one.length, one.length));
        if (one.isSmall) small.setMatrixAt(smallShown++, matrix);
        else large.setMatrixAt(largeShown++, matrix);
      }
      small.count = smallShown;
      large.count = largeShown;
      small.instanceMatrix.needsUpdate = true;
      large.instanceMatrix.needsUpdate = true;
    },
  };
}
