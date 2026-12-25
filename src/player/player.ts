import type { PerspectiveCamera } from 'three';
import type { WaveModel } from '../sea/wave-model';
import { createCaptions } from '../ui/captions';
import { createFlyButtons } from '../ui/fly-buttons';
import { createJoystick } from '../ui/joystick';
import type { IslandShape } from '../world/island-shape';
import type { Landmarks, Point } from '../world/landmarks';
import { createIntro } from './intro';
import { createLookAndKeys } from './look-and-keys';
import { moveLevel, type Eye } from './move-level';
import { createPlaceNames } from './place-names';
import { playerConfig } from './player-config';
import { createWalker } from './walking-and-swimming';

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
  readonly position: Eye;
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

const { start, swimming, flying } = playerConfig;

export function createPlayer(dependencies: PlayerDependencies): Player {
  const { camera, canvas, elements, island, sandbank, landmarks, hasCamp, waves } = dependencies;
  const position: Eye = {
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
  let isSwimmingHintShown = false;

  const walker = createWalker({
    position,
    controls,
    groundHeight: island.groundHeight,
    waves,
    onSwimming: showSwimmingHintOnce,
  });

  /** The stick moves the eye the way it looks, faster the higher it is; `climb` moves it straight up or down. */
  function fly(forward: number, sideways: number, climb: number, dt: number): void {
    const aboveSurface = Math.max(0, position.y - Math.max(groundHeight, 0));
    const isHurrying = controls.isHurrying || flyButtons.isFast;
    const speed =
      (flying.speed + flying.speedPerMetreOfHeight * aboveSurface) *
      controls.flyingPace *
      (isHurrying ? flying.hurry : 1);
    const { yaw, pitch } = controls;
    const forwardLevel = forward * Math.cos(pitch);
    moveLevel(position, yaw, forwardLevel, sideways, speed, dt, flying.farthestFromCentre);
    groundHeight = island.groundHeight(position.x, position.z);
    const climbed = position.y + (Math.sin(pitch) * forward + climb) * speed * dt;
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
      return isFlying ? 0 : walker.ridden;
    },
    get isIntroRunning() {
      return intro.isRunning;
    },
    get isFlying() {
      return isFlying;
    },

    setFlying,

    get isEyeSteady() {
      return walker.isEyeSteady;
    },
    setEyeSteady(isSteady) {
      walker.isEyeSteady = isSteady;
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
      else groundHeight = walker.goOn(time, dt, forward, sideways);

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
