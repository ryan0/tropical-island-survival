import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Scene } from 'three';
import { FULL_TURN, lengthOfSides } from '../../core/maths';
import type { Random } from '../../core/random';
import type { Point } from '../../world/landmarks';
import type { CoralHead } from '../../world/reef/coral-heads';
import { staysUnderTheSea } from '../../sea/under-water-picture';
import { fishKinds } from './fish-kinds';
import { createFishModel } from './fish-model';
import { fishConfig } from './fish-config';
import { partRoundTheEye } from '../part-round-the-eye';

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
   * `time` is the clock the waves run by. Only the fish of heads near the viewer are drawn;
   * `seenWithin` is how far off a fish can be made out from where the viewer is.
   */
  update(
    time: number,
    viewer: Point & { y: number },
    seenWithin: number,
    isEyeAboveSea: boolean,
  ): void;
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

    const count = head.radius > 3.2 ? 2 : random() < 0.5 ? 1 : 0;
    for (let i = 0; i < count; i++) {
      // Round the outside of the head, clear of the coral on top.
      const startsAt = random() * FULL_TURN;
      const circle = (1.15 + random() * 0.3) * head.radius;
      const height = head.floor + head.height * (0.3 + random() * 0.5);
      const pace =
        ((0.16 + random() * 0.2) * (random() < 0.5 ? 1 : -1)) / Math.max(1, head.radius * 0.3);
      const phase = random() * FULL_TURN;
      const length = 0.13 + random() * 0.04;
      fish.push({ head, startsAt, circle, height, pace, phase, length });
    }
  }

  const model = createFishModel(fishKinds.butterflyfish);
  const mesh = new InstancedMesh(model.shape, model.material, Math.max(1, fish.length));
  mesh.name = 'butterflyfish';
  // Only the first `count` places are drawn, and those are wherever the fish are.
  mesh.frustumCulled = false;
  staysUnderTheSea(mesh);
  scene.add(mesh);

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
      Math.min(highest, one.height + 0.1 * Math.sin(time * 0.9 + one.phase)),
      one.head.z + Math.sin(angle) * circle,
    );
  }

  return {
    update(time, viewer, seenWithin, isEyeAboveSea) {
      // The mesh's first places are filled afresh with the fish near enough to be drawn.
      let shown = 0;
      model.swimming.value = time;
      mesh.geometry = isEyeAboveSea ? model.shapeFromAbove : model.shape;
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
        partRoundTheEye(viewer, position, config.partsRound);
        position.y = Math.min(highest, position.y);
        matrix.compose(position, facing, scale.set(one.length, one.length, one.length));
        mesh.setMatrixAt(shown++, matrix);
      }
      mesh.count = shown;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
