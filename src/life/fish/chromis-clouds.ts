import {
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type Scene,
} from 'three';
import { FULL_TURN, lengthOfSides, smoothstep } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { staysUnderTheSea } from '../../sea/under-water-picture';
import type { CoralHead } from '../../world/reef/coral-heads';
import type { GroundHeight } from '../../world/landmarks';
import { seaPlantsConfig } from '../../world/sea-plants/sea-plants-config';
import { fishKinds } from './fish-kinds';
import { createFishModel } from './fish-model';
import { fishConfig } from './fish-config';
import { partRoundTheEye } from '../part-round-the-eye';

// Blue-green chromis, the small fish that hang in a cloud over every great coral of a lagoon and pick what the
// water brings them: each about its own place, all heading into the current and rocked by one swell, and those
// that something large comes near draw down to the coral out of its way.

export interface ChromisCloudsDependencies {
  scene: Scene;
  random: Random;
  groundHeight: GroundHeight;
  heads: readonly CoralHead[];
  thickets: readonly CoralHead[];
}

export interface ChromisClouds {
  /** `time` is the clock the waves run by. */
  update(time: number, eye: Eye, isEyeAboveSea: boolean): void;
}

type Eye = Readonly<{ x: number; y: number; z: number }>;

interface OneChromis {
  /** Its own place, from the coral's middle, as shares of the coral's width and height. */
  outX: number;
  outZ: number;
  up: number;
  length: number;
  pace: number;
  phase: number;
}

interface Cloud {
  coral: CoralHead;
  fish: OneChromis[];
}

const config = fishConfig.chromis;
const { period, length: swellLength } = seaPlantsConfig.sway;
// A nose turns towards where the fish is bound through the water by what it does over so long a time (s).
const SECONDS_AHEAD = 0.1;
const NUMBERS_IN_A_MATRIX = 16;

export function createChromisClouds(dependencies: ChromisCloudsDependencies): ChromisClouds {
  const { scene, random, groundHeight, heads, thickets } = dependencies;
  const { smallestHead, highest } = fishConfig.roundCorals;

  /** Hangs so many fish over a coral, in knots, each over a part of the coral that its fish keep to. */
  function gather(coral: CoralHead, count: number): Cloud {
    const { x, z, floor, radius, height } = coral;
    const lowest = config.overTheFloor;
    const topmost = highest - config.underTheSurface;
    const knots = Array.from(
      { length: Math.max(1, Math.round(count / config.inAKnot)) },
      (_, knot) => {
        const around = random() * FULL_TURN;
        const rise = knot === 0 ? within(random, [0.75, 0.95]) : within(random, [0.3, 0.9]);
        const level = Math.sqrt(1 - rise * rise);
        return { x: Math.cos(around) * level, up: rise, z: Math.sin(around) * level };
      },
    );
    const fish: OneChromis[] = [];
    for (let tries = 0; fish.length < count && tries < 12 * count; tries++) {
      const knot = knots[tries % knots.length];
      const out = within(random, config.keepsOut);
      const outX = knot.x * out + (scattered() * config.knotReach) / radius;
      const outZ = knot.z * out + (scattered() * config.knotReach) / radius;
      const up = knot.up * out + (0.6 * scattered() * config.knotReach) / height;
      const y = floor + up * height;
      const ground = groundHeight(x + outX * radius, z + outZ * radius);
      if (lengthOfSides(outX, up, outZ) < config.keepsOut[0]) continue;
      if (y > topmost || y < ground + lowest) continue;
      fish.push({
        outX,
        outZ,
        up,
        length: within(random, config.length),
        pace: within(random, config.strayPace),
        phase: random() * FULL_TURN,
      });
    }
    return { coral, fish };
  }

  /** From -1 to 1, and most often near 0. */
  function scattered(): number {
    return random() + random() - 1;
  }

  const { least, forEachMetre, most } = config.fish;
  const clouds = [
    ...heads
      .filter(({ radius }) => radius > smallestHead)
      .map((head) =>
        gather(
          head,
          Math.min(most, Math.round(least + forEachMetre * (head.radius - smallestHead))),
        ),
      ),
    ...thickets.map((thicket) => gather(thicket, Math.round(within(random, config.overThicket)))),
  ];

  const model = createFishModel(fishKinds.chromis);
  const [near, far] = [model.shape, model.shapeFromAbove].map((shape) => {
    const mesh = new InstancedMesh(shape, model.material, config.mostShown);
    mesh.name = 'chromis';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // (only the first `count` places are drawn, and those are wherever the fish are)
    mesh.frustumCulled = false;
    staysUnderTheSea(mesh);
    scene.add(mesh);
    return mesh;
  });

  const matrix = new Matrix4();
  const facing = new Quaternion();
  const scale = new Vector3();
  const place = new Vector3();
  const ahead = new Vector3();
  const heading = new Euler(0, 0, 0, 'YZX');

  /** Where a fish is, but for the swell, which carries it and the water round it alike. */
  function findPlace(
    one: OneChromis,
    coral: CoralHead,
    eye: Eye,
    time: number,
    found: Vector3,
  ): void {
    const { outX, outZ, up, pace, phase } = one;
    const fromEye = lengthOfSides(
      coral.x + outX * coral.radius - eye.x,
      coral.floor + up * coral.height - eye.y,
      coral.z + outZ * coral.radius - eye.z,
    );
    const fright = smoothstep(config.shyFrom, config.shyWithin, fromEye);
    const out = lengthOfSides(outX, up, outZ);
    const slipsBack = Math.min(out - config.hidesAt, config.shyReach / coral.radius);
    const drawnIn = 1 - (fright * slipsBack) / out;
    const strays = config.strays * (1 - 0.6 * fright);
    const at = time * pace;
    found.set(
      coral.x + outX * drawnIn * coral.radius + strays * Math.sin(at + phase),
      coral.floor +
        up * drawnIn * coral.height +
        0.5 * strays * Math.sin(at * 0.83 + phase * 3) +
        0.3 * strays * Math.sin(at * 2.1 + phase),
      coral.z + outZ * drawnIn * coral.radius + strays * Math.sin(at * 1.13 + phase * 2),
    );
  }

  function show(mesh: InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.visible = count > 0;
    // (only what is drawn is handed to the graphics card)
    mesh.instanceMatrix.updateRange.count = count * NUMBERS_IN_A_MATRIX;
    mesh.instanceMatrix.needsUpdate = count > 0;
  }

  return {
    update(time, eye, isEyeAboveSea) {
      model.swimming.value = time;
      let nearShown = 0;
      let farShown = 0;
      const shownWithin = isEyeAboveSea ? config.shownFromAboveWithin : config.shownWithin;
      const [currentX, currentZ] = config.current;
      for (const { coral, fish } of clouds) {
        const fromMiddle = lengthOfSides(coral.x - eye.x, coral.floor - eye.y, coral.z - eye.z);
        if (fromMiddle - coral.radius > shownWithin) continue;

        // (as it pushes the plants round them: reef-material.ts)
        const pushed = FULL_TURN * (time / period + coral.z / swellLength);
        const surged = config.surge * (Math.sin(pushed) + 0.25 * Math.sin(pushed * 0.43 + 1));
        for (const one of fish) {
          findPlace(one, coral, eye, time, place);
          findPlace(one, coral, eye, time + SECONDS_AHEAD, ahead);
          const throughX = (config.turnsTo * (ahead.x - place.x)) / SECONDS_AHEAD - currentX;
          const throughZ = (config.turnsTo * (ahead.z - place.z)) / SECONDS_AHEAD - currentZ;
          const rises = (ahead.y - place.y) / SECONDS_AHEAD;
          // (A turn about the upright axis carries the nose, +x, to (cos, 0, -sin).)
          heading.set(
            0,
            Math.atan2(-throughZ, throughX) + 0.12 * Math.sin(one.phase * 5),
            0.6 * Math.atan2(rises, lengthOfSides(throughX, throughZ) + 0.05),
          );
          facing.setFromEuler(heading);
          place.z -= surged;
          // They part round the eye, however straight it swims at them.
          partRoundTheEye(eye, place, config.partsRound);
          place.y = Math.min(highest - 0.5 * one.length, place.y);
          matrix.compose(place, facing, scale.setScalar(one.length));
          const fromEye = lengthOfSides(place.x - eye.x, place.y - eye.y, place.z - eye.z);
          if (fromEye < config.finelyWithin && nearShown < config.mostShown)
            near.setMatrixAt(nearShown++, matrix);
          else if (farShown < config.mostShown) far.setMatrixAt(farShown++, matrix);
        }
      }
      show(near, nearShown);
      show(far, farShown);
    },
  };
}
