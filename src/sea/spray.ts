import { Vector3, type PerspectiveCamera, type Scene } from 'three';
import { lengthOfSides, pixelsPerMetreAtAMetre } from '../core/maths';
import type { Random } from '../core/random';
import type { IslandShape } from '../world/island-shape';
import {
  createBubblePlumes,
  type BreakingWaterBursts,
  type BubblePlumeUniforms,
} from './bubble-plumes';
import type { BreakLineFromCentre } from './crest-rays';
import { seaConfig } from './sea-config';
import { createSprayBursts, type BreakingSpot } from './spray-bursts';
import { sprayConfig } from './spray-config';
import { createSprayDroplets, type LightOfTheHourUniforms } from './spray-droplets';
import type { WaveModel } from './wave-model';

// Spray thrown up where waves break on the reef and where water hits rocks and posts standing in
// the surf. Each frame the wave model is sampled over the reef near the camera, and along the main
// swell's crest there, and spray is thrown where a lip lands, where a lip is falling and from
// bores; then every droplet in the air moves on.

/** A rock or post standing in the surf. */
export interface SurfObstacle {
  x: number;
  z: number;
  radius: number;
  /** The ground's height at its foot. */
  groundHeight: number;
}

export interface SprayDependencies {
  scene: Scene;
  camera: PerspectiveCamera;
  /** The stream the spray draws from as it runs. */
  random: Random;
  /** A stream of its own for the spray along the crest, so that it moves none of the rest. */
  randomOnCrest: Random;
  /** A stream of its own for the bubbles breaking water drives under, seen from under water. */
  randomUnderWater: Random;
  /** Of the uniforms every shader shares: the bubbles' two, and the light of the hour for the spray. */
  uniforms: BubblePlumeUniforms & LightOfTheHourUniforms;
  waves: WaveModel;
  /**
   * How far outside the line its waves break on the main swell's crest lies in a direction, at a
   * time on the waves' clock; undefined where there is none to find (crest-picture.ts).
   */
  crestOutsideLine: (direction: number, time: number) => number | undefined;
  island: Pick<IslandShape, 'radius' | 'reefFromCentre'>;
  /** The line the swell breaks on at the reef. */
  reefBreakLine: BreakLineFromCentre;
  /** Biggest first. Each draws from `random` in turn, so their order decides where spray flies. */
  obstacles: readonly SurfObstacle[];
}

export interface SprayFrame {
  /** The clock the waves run by: stopped when a test stops the waves, so spray follows them. */
  time: number;
  dt: number;
  /** 0 at night to 1 in full day. */
  daylight: number;
  /** 0 by day to 1 at night. */
  night: number;
  isCameraUnderWater: boolean;
  /** A debug switch: with the sea drained nothing is thrown. */
  isSeaDrained: boolean;
  pixelRatio: number;
  /** The view's height in CSS pixels. */
  viewHeight: number;
}

export interface Spray {
  update(frame: SprayFrame): void;
  /** A debug switch: whether spray is thrown along the crest too, to see what it costs. */
  throwFromCrest: (isThrown: boolean) => void;
  readonly isThrownFromCrest: boolean;
  /**
   * A debug switch for comparing: every spot looked at however far the eye is, as it once was
   * (spray-config.ts, `aSpotStandsForOneMoreBeyond`).
   */
  lookAtEverySpot: (isEvery: boolean) => void;
  readonly looksAtEverySpot: boolean;
}

/** Where breaking water is looked for in a frame. (Directions are from the atoll's centre.) */
interface Search {
  time: number;
  /** The direction of the camera, and of a spot ahead of it: half the spots lie round each. */
  beside: number;
  ahead: number;
  /** How many spots each spot looked at stands for (spray-config.ts, `aSpotStandsForOneMoreBeyond`). */
  standsFor: number;
  /** What a chance comes to in this frame, by how long it is. */
  frameShare: number;
}

const config = sprayConfig;
// A frame of no time would have the water rising infinitely fast.
const SHORTEST_FRAME = 0.008;

export function createSpray(dependencies: SprayDependencies): Spray {
  const { scene, camera, random, waves, island, reefBreakLine, obstacles } = dependencies;
  const { randomOnCrest, crestOutsideLine, randomUnderWater, uniforms } = dependencies;
  const facing = new Vector3();
  const droplets = createSprayDroplets(scene, uniforms);
  const bursts = createSprayBursts(random, droplets);
  const burstsOnCrest = createSprayBursts(randomOnCrest, droplets);
  const plumes = createBubblePlumes({ scene, uniforms, random: randomUnderWater, waves });
  const spot: BreakingSpot = { x: 0, z: 0, surface: 0, inwardX: 0, inwardZ: 0, breakerHeight: 0 };
  // (none for one that was not looked at the frame before)
  const surfaceBefore = obstacles.map((): number | undefined => undefined);
  const search: Search = { time: 0, beside: 0, ahead: 0, standsFor: 1, frameShare: 0 };
  let isThrownFromCrest = true;
  let looksAtEverySpot = false;

  /** How many spots each spot stands for, by how far the eye is from the line the swell breaks on in its direction. */
  function spotsStoodFor(cameraDistance: number, cameraDirection: number): number {
    if (looksAtEverySpot) return 1;
    const fromBreakLine = Math.abs(cameraDistance - reefBreakLine(cameraDirection));
    let standsFor = 1;
    for (const distance of config.aSpotStandsForOneMoreBeyond) {
      if (fromBreakLine > distance) standsFor++;
    }
    return standsFor;
  }

  /** Points the frame's search at the water round the camera, and at the stretch of reef it faces. */
  function searchFrom({ time, dt }: SprayFrame, cameraDistance: number, cameraDirection: number) {
    search.time = time;
    search.frameShare = Math.min(1, dt * config.chanceFrameRate);
    const { x, z } = camera.position;
    camera.getWorldDirection(facing);
    search.beside = cameraDirection;
    search.ahead = Math.atan2(z + facing.z * config.lookAhead, x + facing.x * config.lookAhead);
    search.standsFor = spotsStoodFor(cameraDistance, cameraDirection);
  }

  /** The direction of the next spot: beside the camera and ahead of it in turn. */
  function directionOfSpot(index: number, draw: Random): number {
    const isBesideCamera = index % 2 === 1;
    return (
      (isBesideCamera ? search.beside : search.ahead) +
      (draw() - 0.5) * (isBesideCamera ? config.spreadBeside : config.spreadAhead)
    );
  }

  /**
   * Asks the wave model whether water breaks at the spot so far from the atoll's centre in a
   * direction. Where it does, what the model finds goes into `spot` and `waves.spot`.
   */
  function breaksAtSpot(direction: number, fromCentre: number): boolean {
    const { time } = search;
    spot.x = Math.cos(direction) * fromCentre;
    spot.z = Math.sin(direction) * fromCentre;
    if (!waves.breaksAt(spot.x, spot.z, time)) return false;
    spot.surface = waves.heightAt(spot.x, spot.z, time);
    spot.inwardX = -Math.cos(direction);
    spot.inwardZ = -Math.sin(direction);
    spot.breakerHeight = waves.spot.breakerHeight;
    return true;
  }

  /**
   * Throws spray along the main swell's crest near the camera, where its lip is falling and
   * where it has landed.
   */
  function throwFromTheCrest(into: BreakingWaterBursts): void {
    const { standsFor, frameShare } = search;
    const { onCrest, landingLip, fallingLip } = config;
    const [behind, ahead] = onCrest.aheadOfCrest;
    const spots = Math.round(onCrest.spotsSampled / standsFor);
    for (let i = 0; i < spots; i++) {
      const direction = directionOfSpot(i, randomOnCrest);
      const aheadOfCrest = behind + randomOnCrest() * (ahead - behind);
      const outsideLine = crestOutsideLine(direction, search.time);
      if (outsideLine === undefined) continue;
      const fromCentre = reefBreakLine(direction) + outsideLine - aheadOfCrest;
      if (!breaksAtSpot(direction, fromCentre)) continue;
      const wave = waves.spot;
      const bursting = Math.max(wave.landingLip, onCrest.tumblingAsLanding * wave.bore);
      for (let stoodFor = 0; stoodFor < standsFor; stoodFor++) {
        if (
          bursting > landingLip.throwsAbove &&
          randomOnCrest() < bursting * onCrest.landingChance * frameShare
        ) {
          into.fromBurstingCrest(spot);
        } else if (
          wave.fallingLip > fallingLip.throwsAbove &&
          randomOnCrest() < wave.fallingLip * onCrest.fallingChance * frameShare
        ) {
          into.fromFallingLip(spot);
        }
      }
    }
  }

  /** Throws spray where waves break on the reef near the camera. */
  function throwFromTheReef(into: BreakingWaterBursts): void {
    const { standsFor, frameShare } = search;
    const { landingLip, fallingLip, bore } = config;
    const spots = Math.round(config.spotsSampled / standsFor);
    for (let i = 0; i < spots; i++) {
      const direction = directionOfSpot(i, random);
      const outsideShore =
        seaConfig.reefBreak - config.insideBreakLine + random() * config.breakingWidth;
      if (!breaksAtSpot(direction, island.reefFromCentre(outsideShore, direction))) continue;
      const wave = waves.spot;

      for (let stoodFor = 0; stoodFor < standsFor; stoodFor++) {
        if (
          wave.landingLip > landingLip.throwsAbove &&
          random() < wave.landingLip * landingLip.chance * frameShare
        ) {
          into.fromLandingLip(spot);
        } else if (
          wave.fallingLip > fallingLip.throwsAbove &&
          random() < wave.fallingLip * fallingLip.chance * frameShare
        ) {
          into.fromFallingLip(spot);
        } else if (
          wave.bore > bore.throwsAbove &&
          random() < wave.bore * bore.chance * frameShare
        ) {
          into.fromBore(spot);
        }
      }
    }
  }

  // Water hits a rock or post hard as it rises fast round it, as a bore runs into it, and as a
  // lip lands on it.
  function throwFromObstacles(time: number, dt: number): void {
    const hitting = config.obstacles;
    for (let i = 0; i < obstacles.length; i++) {
      const obstacle = obstacles[i];
      const { x, z } = camera.position;
      if (lengthOfSides(obstacle.x - x, obstacle.z - z) > hitting.lookedAtWithin) {
        surfaceBefore[i] = undefined;
        continue;
      }
      const surface = waves.heightAt(obstacle.x, obstacle.z, time);
      const before = surfaceBefore[i] ?? surface;
      const rising = (surface - before) / Math.max(dt, SHORTEST_FRAME);
      surfaceBefore[i] = surface;
      if (surface > obstacle.groundHeight + hitting.wetAbove) {
        const wave = waves.spot;
        const force =
          Math.max(0, rising - hitting.risingFasterThan) * hitting.fromRising +
          wave.bore * hitting.fromBore +
          wave.landingLip;
        if (force > hitting.throwsAbove && random() < force * dt * hitting.chancePerSecond) {
          bursts.fromObstacle(obstacle, surface, force);
        }
      }
    }
  }

  return {
    update(frame) {
      const { time, dt } = frame;
      const cameraDistance = lengthOfSides(camera.position.x, camera.position.z);
      const cameraDirection = Math.atan2(camera.position.z, camera.position.x);
      const fromShore = Math.abs(cameraDistance - island.radius(cameraDirection));
      if (fromShore < config.nearShoreline && !frame.isSeaDrained) {
        searchFrom(frame, cameraDistance, cameraDirection);
        // Under the water, breaking water drives bubbles down where above it it would throw spray.
        const { isCameraUnderWater } = frame;
        throwFromTheReef(isCameraUnderWater ? plumes : bursts);
        if (isThrownFromCrest) throwFromTheCrest(isCameraUnderWater ? plumes : burstsOnCrest);
        if (!isCameraUnderWater) throwFromObstacles(time, dt);
      }

      droplets.move(dt);
      plumes.move(dt, time);
      const focalLength = pixelsPerMetreAtAMetre(camera.fov, frame.pixelRatio * frame.viewHeight);
      droplets.show(focalLength);
      plumes.show(focalLength, frame.daylight, frame.night);
    },

    throwFromCrest(isThrown) {
      isThrownFromCrest = isThrown;
    },
    get isThrownFromCrest() {
      return isThrownFromCrest;
    },
    lookAtEverySpot(isEvery) {
      looksAtEverySpot = isEvery;
    },
    get looksAtEverySpot() {
      return looksAtEverySpot;
    },
  };
}
