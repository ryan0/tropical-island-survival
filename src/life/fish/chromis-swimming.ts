import {
  DynamicDrawUsage,
  Euler,
  Quaternion,
  Vector3,
  type InstancedMesh,
  type Scene,
} from 'three';
import { FULL_TURN, lengthOfSides, smoothstep } from '../../core/maths';
import { staysUnderTheSea } from '../../sea/under-water-picture';
import { addInstances, createInstancePlacer } from '../../world/instances';
import type { CoralHead } from '../../world/reef/coral-heads';
import { seaPlantsConfig } from '../../world/sea-plants/sea-plants-config';
import { partRoundTheEye, type Eye } from '../part-round-the-eye';
import { yawAlong } from '../yaw-along';
import { CHROMIS } from './chromis';
import {
  createChromisClouds,
  type ChromisCloudsDependencies,
  type OneChromis,
} from './chromis-clouds';
import { fishConfig } from './fish-config';
import { createFishModel } from './fish-model';

// How the chromis over a coral swim: each about its own place, all heading into the current and rocked by one swell,
// and those that something large comes near draw down to the coral out of its way.

export interface SwimmingChromis {
  /** `time` is the clock the waves run by. */
  update(time: number, eye: Eye, isEyeAboveSea: boolean): void;
}

const config = fishConfig.chromis;
const { period, length: swellLength } = seaPlantsConfig.sway;
const [currentX, currentZ] = config.current;
const { highest } = fishConfig.roundCorals;
// A nose turns towards where the fish is bound through the water by what it does over so long a time (s).
const SECONDS_AHEAD = 0.1;
const NUMBERS_IN_A_MATRIX = 16;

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

/** How far the swell has carried the water at a coral, and the fish in it. (It pushes the plants so: reef-material.ts.) */
function surgeAt(coral: CoralHead, time: number): number {
  const pushed = FULL_TURN * (time / period + coral.z / swellLength);
  return config.surge * (Math.sin(pushed) + 0.25 * Math.sin(pushed * 0.43 + 1));
}

export function createSwimmingChromis({
  scene,
  ...dependencies
}: ChromisCloudsDependencies & { scene: Scene }): SwimmingChromis {
  const clouds = createChromisClouds(dependencies);
  const model = createFishModel(CHROMIS);
  const [near, far] = [model.shape, model.shapeFromAbove].map((shape) => {
    const mesh = addInstances(scene, shape, model.material, config.mostShown);
    mesh.name = 'chromis';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    staysUnderTheSea(mesh);
    return mesh;
  });

  const placeInstance = createInstancePlacer();
  const facing = new Quaternion();
  const place = new Vector3();
  const ahead = new Vector3();
  const heading = new Euler(0, 0, 0, 'YZX');

  function show(one: OneChromis, coral: CoralHead, surge: number, eye: Eye, time: number): void {
    findPlace(one, coral, eye, time, place);
    findPlace(one, coral, eye, time + SECONDS_AHEAD, ahead);
    const throughX = (config.turnsTo * (ahead.x - place.x)) / SECONDS_AHEAD - currentX;
    const throughZ = (config.turnsTo * (ahead.z - place.z)) / SECONDS_AHEAD - currentZ;
    const rises = (ahead.y - place.y) / SECONDS_AHEAD;
    heading.set(
      0,
      yawAlong(throughX, throughZ) + 0.12 * Math.sin(one.phase * 5),
      0.6 * Math.atan2(rises, lengthOfSides(throughX, throughZ) + 0.05),
    );
    facing.setFromEuler(heading);
    place.z -= surge;
    // They part round the eye, however straight it swims at them.
    partRoundTheEye(eye, place, config.partsRound);
    const { length } = one;
    place.y = Math.min(highest - 0.5 * length, place.y);
    const fromEye = lengthOfSides(place.x - eye.x, place.y - eye.y, place.z - eye.z);
    const isNear = fromEye < config.finelyWithin && near.count < config.mostShown;
    const mesh = isNear ? near : far;
    if (mesh.count === config.mostShown) return;
    placeInstance(mesh, mesh.count++, place.x, place.y, place.z, facing, length, length, length);
  }

  function handOver(mesh: InstancedMesh): void {
    mesh.visible = mesh.count > 0;
    // (only what is drawn is handed to the graphics card)
    mesh.instanceMatrix.updateRange.count = mesh.count * NUMBERS_IN_A_MATRIX;
    mesh.instanceMatrix.needsUpdate = mesh.count > 0;
  }

  return {
    update(time, eye, isEyeAboveSea) {
      model.swimming.value = time;
      near.count = 0;
      far.count = 0;
      const shownWithin = isEyeAboveSea ? config.shownFromAboveWithin : config.shownWithin;
      for (const { coral, fish } of clouds) {
        const fromMiddle = lengthOfSides(coral.x - eye.x, coral.floor - eye.y, coral.z - eye.z);
        if (fromMiddle - coral.radius > shownWithin) continue;

        const surge = surgeAt(coral, time);
        for (const one of fish) show(one, coral, surge, eye, time);
      }
      handOver(near);
      handOver(far);
    },
  };
}
