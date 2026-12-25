import type { PerspectiveCamera } from 'three';
import { lengthOfSides, mix } from '../core/maths';
import type { WaveModel } from '../sea/wave-model';
import { createCaptions } from '../ui/captions';
import { createFlyButtons } from '../ui/fly-buttons';
import { createJoystick } from '../ui/joystick';
import type { IslandShape } from '../world/island-shape';
import type { Landmarks, Point } from '../world/landmarks';
import { createIntro } from './intro';
import { createLookAndKeys } from './look-and-keys';
import { createPlaceNames } from './place-names';
import { playerConfig } from './player-config';

export interface PlayerDependencies {
  /** The scene's camera, turned in the order yaw, pitch, roll ('YXZ'). */
  camera: PerspectiveCamera;
  /** The picture, which is dragged to look round. */
  canvas: HTMLCanvasElement;
  elements: {
    title: HTMLElement;
    /** Says how to walk and look, until the stick is first used. */
    hint: HTMLElement;
    joystickPad: HTMLElement;
    joystickKnob: HTMLElement;
    caption: HTMLElement;
    /** Where the buttons that fly up, down and fast are put. */
    flyButtonsParent: HTMLElement;
  };
  island: IslandShape;
  /** The sandbank in the lagoon. */
  sandbank: Point;
  landmarks: Landmarks;
  /** Whether the camp is there: its fire and shelter are named places. */
  hasCamp: boolean;
  waves: WaveModel;
}

export interface PlayerFrame {
  /** Seconds since the scene started, and the frame's step. */
  time: number;
  dt: number;
  /** For tests: a pose the camera takes whatever the player does: x, y, z, yaw, pitch. */
  cameraOverride: readonly [number, number, number, number, number] | undefined;
}

export interface Player {
  /** Where the eye is. The same object throughout: others keep hold of it. */
  readonly position: { x: number; y: number; z: number };
  /** The height of the ground under the player, as of the last update. */
  readonly groundHeight: number;
  /**
   * How far the waves a swimmer rides have lifted his eye above where it would be on a still
   * sea, in metres: nought for anyone not afloat.
   */
  readonly liftedByWaves: number;
  readonly isIntroRunning: boolean;
  /**
   * Flying: the stick moves the eye the way it looks, over land and sea alike, and nothing holds
   * it to the ground. Space and C (or the buttons, on a phone) take it straight up and down, Shift
   * (or `fast`) hurries it, and the mouse wheel sets its pace. For looking at the scene from
   * anywhere; the debug panel switches it. When it is switched off the player comes down where
   * the eye was.
   */
  readonly isFlying: boolean;
  setFlying(isFlying: boolean): void;
  /**
   * A debug switch, kept for comparing: a steady eye does not bob with each step, nor rise and
   * fall while afloat, nor ride the waves (one higher than the swimmer's eye goes over it).
   */
  readonly isEyeSteady: boolean;
  setEyeSteady(isSteady: boolean): void;
  /** Flies the eye to a place, looking a given way. */
  flyTo(x: number, y: number, z: number, yaw: number, pitch: number): void;
  /** Walking, swimming and diving, or flying; the opening fly-in; and the camera. */
  update(frame: PlayerFrame): void;
  /** Shows a place's name as the player comes into it. Called later in the frame than `update`. */
  updatePlaceNames(dt: number): void;
  /** For tests: puts the player somewhere, facing a direction. */
  place(x: number, z: number, yaw: number, pitch: number): void;
  /** For tests: ends the fly-in at once. */
  endIntro(): void;
}

const { start, walking, wading, liftedByWaves, swimming, flying } = playerConfig;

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
  const dived = Math.max(0, Math.min(1, -swimmersEye / swimming.divedBy));
  return mix(swimming.speed, swimming.divedSpeed, dived);
}

/** The lowest a swimmer's eye comes in a dive over ground so high. */
function lowestDiveOver(ground: number): number {
  const { none, whole } = swimming.divesOverGround;
  const howFar = Math.max(0, Math.min(1, (ground - none) / (whole - none)));
  return mix(swimming.surfaceEyeHeight, ground + swimming.aboveSeaFloor, howFar);
}

/** The share of a walker's bob that a wader's step has, over ground so high. */
function bobOver(ground: number): number {
  const howDeep = Math.max(0, Math.min(1, -ground / SWIMMING_DEPTH));
  return mix(1, wading.bobChestDeep, howDeep);
}

export function createPlayer(dependencies: PlayerDependencies): Player {
  const { camera, canvas, elements, island, sandbank, landmarks, hasCamp, waves } = dependencies;
  const position: Player['position'] = {
    x: start.x,
    y: start.eyeHeight,
    z: landmarks.shoreZ(start.x, start.beachHeight) - start.inlandOfBeach,
  };
  const captions = createCaptions(elements.caption);
  const intro = createIntro(camera, position, elements.title);
  const hurryIntro = () => {
    intro.hurry();
  };

  let isHintShown = true;
  const stick = createJoystick(elements.joystickPad, elements.joystickKnob, () => {
    hurryIntro();
    if (!isHintShown) return;

    isHintShown = false;
    elements.hint.style.opacity = '0';
  });
  const controls = createLookAndKeys(canvas, hurryIntro);
  const flyButtons = createFlyButtons(elements.flyButtonsParent);
  const placeNames = createPlaceNames({ captions, island, sandbank, landmarks, hasCamp, intro });

  let groundHeight = 0;
  let isFlying = false;
  let isEyeSteady = false;
  let pace: number = walking.speed;
  // The height of the water under a swimmer, as his eye rides it.
  let ridden = 0;
  let stepPhase = 0;
  let swimmingEyeHeight: number = swimming.surfaceEyeHeight;
  let isSwimmingHintShown = false;

  function move(
    forward: number,
    sideways: number,
    speed: number,
    dt: number,
    farthest: number,
  ): void {
    const { yaw } = controls;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    position.x += (forwardX * forward + rightX * sideways) * speed * dt;
    position.z += (forwardZ * forward + rightZ * sideways) * speed * dt;

    const fromCentre = lengthOfSides(position.x, position.z);
    if (fromCentre > farthest) {
      position.x *= farthest / fromCentre;
      position.z *= farthest / fromCentre;
    }
  }

  /** The stick moves the eye the way it looks, faster the higher it is; `climb` moves it straight up or down. */
  function fly(forward: number, sideways: number, climb: number, dt: number): void {
    const aboveSurface = Math.max(0, position.y - Math.max(groundHeight, 0));
    const isHurrying = controls.isHurrying || flyButtons.isFast;
    const speed =
      (flying.speed + flying.speedPerMetreOfHeight * aboveSurface) *
      controls.flyingPace *
      (isHurrying ? flying.hurry : 1);
    move(forward * Math.cos(controls.pitch), sideways, speed, dt, flying.farthestFromCentre);
    groundHeight = island.groundHeight(position.x, position.z);
    const climbed = position.y + (Math.sin(controls.pitch) * forward + climb) * speed * dt;
    position.y = Math.max(
      groundHeight + flying.lowestAboveGround,
      Math.min(flying.highest, climbed),
    );
  }

  function setFlying(shouldFly: boolean): void {
    isFlying = shouldFly;
    flyButtons.show(shouldFly);
    if (shouldFly) intro.end();
  }

  /** Pushing forward while looking down dives; looking up comes back up. */
  function swimmingEye(time: number, dt: number, forward: number, speed: number): number {
    const dived = swimmingEyeHeight + Math.sin(controls.pitch) * forward * speed * dt;
    swimmingEyeHeight = Math.max(
      lowestDiveOver(groundHeight),
      Math.min(swimming.surfaceEyeHeight, dived),
    );
    const isRiding = swimmingEyeHeight > swimming.ridesWavesAbove && !isEyeSteady;
    const surface = isRiding ? waves.heightAt(position.x, position.z, time) : 0;
    ridden += (surface - ridden) * Math.min(1, dt * swimming.rideFollows);
    const float = swimmingEyeHeight > swimming.floatsAbove ? swimming.float : swimming.floatDived;
    const floated = isEyeSteady ? 0 : Math.sin(time * swimming.floatRate) * float;
    const eye = swimmingEyeHeight + ridden + floated;
    return isRiding ? Math.max(eye, overWavesComing(time)) : eye;
  }

  /** Where the eye makes for so that no wave goes over it. */
  function overWavesComing(time: number): number {
    const now = waves.heightAt(position.x, position.z, time);
    const soon = waves.heightAt(position.x, position.z, time + liftedByWaves.seenComing);
    return Math.max(now, soon) + liftedByWaves.over;
  }

  function walkOrSwim(time: number, dt: number, forward: number, sideways: number): void {
    const groundBefore = island.groundHeight(position.x, position.z);
    const isSwimming = groundBefore < swimming.below;
    pace +=
      (paceOver(groundBefore, swimmingEyeHeight) - pace) *
      Math.min(1, dt * playerConfig.paceFollows);
    move(forward, sideways, pace, dt, playerConfig.farthestFromCentre);
    const effort = Math.min(1, lengthOfSides(forward, sideways));
    const stepRate = isSwimming ? swimming.strokeRate : (walking.stepRate * pace) / walking.speed;
    stepPhase += dt * effort * stepRate;

    groundHeight = island.groundHeight(position.x, position.z);
    const isInWater = groundHeight < 0;
    let eyeHeight: number;
    if (groundHeight > swimming.below) {
      // The next swim starts at the surface.
      swimmingEyeHeight = swimming.surfaceEyeHeight;
      ridden -= ridden * Math.min(1, dt * swimming.rideFollows);
      const bob = isEyeSteady ? 0 : walking.bob * bobOver(groundHeight) * effort;
      eyeHeight = groundHeight + walking.eyeHeight + Math.sin(stepPhase) * bob;
      if (isInWater && !isEyeSteady) eyeHeight = Math.max(eyeHeight, overWavesComing(time));
    } else {
      eyeHeight = swimmingEye(time, dt, forward, pace);
      showSwimmingHintOnce();
    }
    position.y += (eyeHeight - position.y) * Math.min(1, dt * playerConfig.eyeFollowRate);
    if (isInWater && !isEyeSteady && swimmingEyeHeight > swimming.ridesWavesAbove) {
      const surface = waves.heightAt(position.x, position.z, time);
      position.y = Math.max(position.y, surface + liftedByWaves.nearest);
    }
  }

  function showSwimmingHintOnce(): void {
    if (isSwimmingHintShown || intro.isRunning) return;

    isSwimmingHintShown = true;
    captions.show(swimming.hint.title, swimming.hint.subtitle, swimming.hint.seconds);
  }

  return {
    position,
    get groundHeight() {
      return groundHeight;
    },
    get liftedByWaves() {
      return isFlying ? 0 : ridden;
    },
    get isIntroRunning() {
      return intro.isRunning;
    },
    get isFlying() {
      return isFlying;
    },

    setFlying,

    get isEyeSteady() {
      return isEyeSteady;
    },
    setEyeSteady(isSteady) {
      isEyeSteady = isSteady;
    },
    flyTo(x, y, z, yaw, pitch) {
      setFlying(true);
      position.x = x;
      position.y = y;
      position.z = z;
      controls.face(yaw, pitch);
    },

    update({ time, dt, cameraOverride }) {
      let forward = controls.forward(-stick.y);
      let sideways = controls.sideways(stick.x);
      controls.turn(dt);
      if (intro.isRunning) {
        forward = 0;
        sideways = 0;
      }

      if (isFlying) fly(forward, sideways, controls.climb(flyButtons.climb), dt);
      else walkOrSwim(time, dt, forward, sideways);

      camera.position.set(position.x, position.y, position.z);
      camera.rotation.set(controls.pitch, controls.yaw, 0);
      intro.update(dt);
      if (cameraOverride !== undefined) {
        camera.position.set(cameraOverride[0], cameraOverride[1], cameraOverride[2]);
        camera.rotation.set(cameraOverride[4], cameraOverride[3], 0);
      }
    },

    updatePlaceNames(dt) {
      if (!isFlying) placeNames.update(position.x, position.z, groundHeight);
      captions.update(dt);
    },

    place(x, z, yaw, pitch) {
      position.x = x;
      position.z = z;
      controls.face(yaw, pitch);
    },

    endIntro() {
      intro.end();
    },
  };
}
