import { Vector4 } from 'three';
import { clamp, lengthOfSides, smoothstep } from '../core/maths';
import type { SharedUniforms } from '../core/shared-uniforms';
import { seaConfig } from './sea-config';

// The wake of someone wading or swimming: at each step through the water a packet of ripples
// leaves to either side of him and falls behind, and the two lines of them are the arms of a V.
// Their shape is the shaders' (shaders/shared/wake-shape.glsl, which says what it is built on):
// here is only where and when each step was made, which way he was going, and what makes one
// step unlike the last. A person in water makes one all the time, and it does what little else
// does in clear shallows: shows that the water has a surface, and where it lies over the floor.

const config = seaConfig.wake;
// Where the wader is said to be while no wake can be seen: far from any water that is drawn.
const NOWHERE = 1e6;

export interface WakeDependencies {
  /** The uniforms every shader shares: the steps and the wader are written into them. */
  uniforms: Pick<SharedUniforms, 'uWakeSteps' | 'uWakeWays' | 'uWader' | 'uSeaLevel'>;
  player: {
    readonly position: { x: number; y: number; z: number };
    readonly groundHeight: number;
    readonly isFlying: boolean;
    readonly isIntroRunning: boolean;
  };
}

export interface Wake {
  /** `time` is the clock the waves run by, `dt` the seconds since the last frame. */
  update(time: number, dt: number): void;
  /** Whether any of the wake can still be seen, by the clock the waves run by. */
  isSeenAt(time: number): boolean;
  /** A cost switch: with no wake, no shader looks for one. */
  readonly isMade: boolean;
  make(isMade: boolean): void;
}

/** As many steps as are kept, none of them yet made: each of no strength. */
export function noWakeSteps(): Vector4[] {
  return Array.from({ length: config.steps }, () => new Vector4(0, 0, 0, 0));
}

/** The way he was going at each: none yet, at a pace that divides nothing by nought. */
export function noWakeWays(): Vector4[] {
  return Array.from({ length: config.steps }, () => new Vector4(1, 0, 1, 0));
}

export function createWake({ uniforms, player }: WakeDependencies): Wake {
  const steps = uniforms.uWakeSteps.value;
  const ways = uniforms.uWakeWays.value;
  const wader = uniforms.uWader.value;
  const { position } = player;
  const last = { x: position.x, z: position.z };
  const lastStep = { x: position.x, z: position.z };
  let newest = 0;
  let isMade = true;
  let nextStride = config.stride;
  let isLeftFoot = false;
  // Chances of the wake's own, the same in every run: a step is never quite like the last.
  let chance = 0.37;
  const anotherChance = () => {
    chance = (chance * 9301 + 0.2113) % 1;
    return chance;
  };

  const isSeenAt = (time: number) =>
    isMade && steps[newest].w > 0 && time - steps[newest].z < config.goneAfter;

  // (The shaders look for a wake only near the wader, each dot step by step: with none to be seen
  // he is put where nothing is near.)
  function sayWhereToLook(isAnySeen: boolean): void {
    if (isAnySeen) wader.set(position.x, position.z, 0, 0);
    else wader.set(NOWHERE, NOWHERE, 0, 0);
  }

  return {
    get isMade() {
      return isMade;
    },
    make(made) {
      isMade = made;
      if (!made) sayWhereToLook(false);
    },

    isSeenAt,

    update(time, dt) {
      if (!isMade) return;

      sayWhereToLook(isSeenAt(time));

      const movedX = position.x - last.x;
      const movedZ = position.z - last.z;
      last.x = position.x;
      last.z = position.z;

      const sinceStepX = position.x - lastStep.x;
      const sinceStepZ = position.z - lastStep.z;
      const sinceStep = lengthOfSides(sinceStepX, sinceStepZ);
      if (sinceStep < nextStride) return;

      lastStep.x = position.x;
      lastStep.z = position.z;
      const wasAStride = sinceStep < 4 * config.stride;
      nextStride = config.stride * (1 + config.strideUneven * (2 * anotherChance() - 1));

      const seaLevel = uniforms.uSeaLevel.value;
      const depth = seaLevel - player.groundHeight;
      // (Not flying over the water, nor with the eye under it: a diver cuts no surface.)
      const isInWater = !player.isFlying && !player.isIntroRunning && position.y > seaLevel;
      const [from, fullFrom] = config.fromDepth;
      const speed = dt > 0 ? lengthOfSides(movedX, movedZ) / dt : 0;
      const strength =
        (isInWater ? smoothstep(from, fullFrom, depth) : 0) *
        clamp(speed / config.fullAtSpeed, 0, 1);
      // (a stride through no water, or one too long to be a stride at all, leaves nothing)
      if (strength <= 0 || !wasAStride) return;

      // The way he went over the stride, a little off; and one foot's packets are not the other's.
      const off = config.headingUneven * (2 * anotherChance() - 1);
      const wayX = (sinceStepX * Math.cos(off) - sinceStepZ * Math.sin(off)) / sinceStep;
      const wayZ = (sinceStepX * Math.sin(off) + sinceStepZ * Math.cos(off)) / sinceStep;
      isLeftFoot = !isLeftFoot;
      const unlike = (isLeftFoot ? 0.1 : 0.55) + 0.35 * anotherChance();

      newest = (newest + 1) % config.steps;
      steps[newest].set(position.x, position.z, time, strength * (0.75 + 0.25 * anotherChance()));
      ways[newest].set(wayX, wayZ, speed, unlike);
      sayWhereToLook(true);
    },
  };
}
