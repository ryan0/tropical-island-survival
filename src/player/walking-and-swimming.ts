import { clamp, lengthOfSides, mix } from '../core/maths';
import type { WaveModel } from '../sea/wave-model';
import type { GroundHeight } from '../world/landmarks';
import type { LookAndKeys } from './look-and-keys';
import { moveLevel, type Eye } from './move-level';
import { playerConfig } from './player-config';

// The player on foot: walking, wading, swimming and diving, by the depth of the water he is in. What he can see of
// it is how fast he goes and where his eye is.

export interface WalkerDependencies {
  position: Eye;
  controls: Pick<LookAndKeys, 'yaw' | 'pitch'>;
  groundHeight: GroundHeight;
  waves: WaveModel;
  /** Called every frame that he swims. */
  onSwimming: () => void;
}

export interface Walker {
  /** The height of the water under a swimmer, as his eye rides it. */
  readonly ridden: number;
  isEyeSteady: boolean;
  /** Takes him on by a frame, pushed so far forward and sideways (-1 to 1); returns the ground's height under him. */
  goOn(time: number, dt: number, forward: number, sideways: number): number;
}

const { walking, wading, liftedByWaves, swimming } = playerConfig;

const SWIMMING_DEPTH = -swimming.below;

/**
 * The pace the player settles to over ground so high (under nought is a depth of water), with a
 * swimmer's eye so high over the still sea.
 */
function paceOver(ground: number, swimmersEye: number): number {
  const depth = -ground;
  if (depth <= 0) return walking.speed;
  if (depth < wading.kneeDeep) {
    return mix(walking.speed, wading.kneeDeepSpeed, depth / wading.kneeDeep);
  }
  if (depth < SWIMMING_DEPTH) {
    const howDeep = (depth - wading.kneeDeep) / (SWIMMING_DEPTH - wading.kneeDeep);
    return mix(wading.kneeDeepSpeed, swimming.speed, howDeep);
  }
  const dived = clamp(-swimmersEye / swimming.divedBy, 0, 1);
  return mix(swimming.speed, swimming.divedSpeed, dived);
}

/** The lowest a swimmer's eye comes in a dive over ground so high. */
function lowestDiveOver(ground: number): number {
  const { none, whole } = swimming.divesOverGround;
  const howFar = clamp((ground - none) / (whole - none), 0, 1);
  return mix(swimming.surfaceEyeHeight, ground + swimming.aboveSeaFloor, howFar);
}

/** The share of a walker's bob that a wader's step has, over ground so high. */
function bobOver(ground: number): number {
  return mix(1, wading.bobChestDeep, clamp(-ground / SWIMMING_DEPTH, 0, 1));
}

export function createWalker(dependencies: WalkerDependencies): Walker {
  const { position, controls, groundHeight, waves, onSwimming } = dependencies;
  let isEyeSteady = false;
  let pace: number = walking.speed;
  let ridden = 0;
  let stepPhase = 0;
  /** How high a swimmer holds his eye over a still sea. */
  let swimmersEye: number = swimming.surfaceEyeHeight;

  /** Where the eye makes for so that no wave goes over it. */
  function overWavesComing(time: number): number {
    const now = waves.heightAt(position.x, position.z, time);
    const soon = waves.heightAt(position.x, position.z, time + liftedByWaves.seenComing);
    return Math.max(now, soon) + liftedByWaves.over;
  }

  function walkersEye(ground: number, time: number, dt: number, effort: number): number {
    // The next swim starts at the surface.
    swimmersEye = swimming.surfaceEyeHeight;
    ridden -= ridden * Math.min(1, dt * swimming.rideFollows);
    const bob = isEyeSteady ? 0 : walking.bob * bobOver(ground) * effort;
    const eye = ground + walking.eyeHeight + Math.sin(stepPhase) * bob;
    return ground < 0 && !isEyeSteady ? Math.max(eye, overWavesComing(time)) : eye;
  }

  /** Pushing forward while looking down dives; looking up comes back up. */
  function swimmersEyeNow(ground: number, time: number, dt: number, forward: number): number {
    const dived = swimmersEye + Math.sin(controls.pitch) * forward * pace * dt;
    swimmersEye = Math.max(lowestDiveOver(ground), Math.min(swimming.surfaceEyeHeight, dived));
    const isRiding = swimmersEye > swimming.ridesWavesAbove && !isEyeSteady;
    const surface = isRiding ? waves.heightAt(position.x, position.z, time) : 0;
    ridden += (surface - ridden) * Math.min(1, dt * swimming.rideFollows);
    const float = swimmersEye > swimming.floatsAbove ? swimming.float : swimming.floatDived;
    const floated = isEyeSteady ? 0 : Math.sin(time * swimming.floatRate) * float;
    const eye = swimmersEye + ridden + floated;
    return isRiding ? Math.max(eye, overWavesComing(time)) : eye;
  }

  return {
    get ridden() {
      return ridden;
    },
    get isEyeSteady() {
      return isEyeSteady;
    },
    set isEyeSteady(isSteady) {
      isEyeSteady = isSteady;
    },

    goOn(time, dt, forward, sideways) {
      const groundBefore = groundHeight(position.x, position.z);
      pace +=
        (paceOver(groundBefore, swimmersEye) - pace) * Math.min(1, dt * playerConfig.paceFollows);
      moveLevel(
        position,
        controls.yaw,
        forward,
        sideways,
        pace,
        dt,
        playerConfig.farthestFromCentre,
      );
      const effort = Math.min(1, lengthOfSides(forward, sideways));
      const wasSwimming = groundBefore < swimming.below;
      const stepRate = wasSwimming
        ? swimming.strokeRate
        : (walking.stepRate * pace) / walking.speed;
      stepPhase += dt * effort * stepRate;

      const ground = groundHeight(position.x, position.z);
      const isSwimming = ground <= swimming.below;
      const eye = isSwimming
        ? swimmersEyeNow(ground, time, dt, forward)
        : walkersEye(ground, time, dt, effort);
      if (isSwimming) onSwimming();
      position.y += (eye - position.y) * Math.min(1, dt * playerConfig.eyeFollowRate);
      if (ground < 0 && !isEyeSteady && swimmersEye > swimming.ridesWavesAbove) {
        const surface = waves.heightAt(position.x, position.z, time);
        position.y = Math.max(position.y, surface + liftedByWaves.nearest);
      }
      return ground;
    },
  };
}
