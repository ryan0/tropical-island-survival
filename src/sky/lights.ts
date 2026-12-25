import {
  DirectionalLight,
  HemisphereLight,
  Vector3,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { clamp, smoothstep } from '../core/maths';
import type { ShadowsBox } from '../world/gathered-instances';
import { createCreepingShadows } from './creeping-shadows';
import { lightsConfig } from './lights-config';
import { halfWidthOfBox, placeBoxAhead } from './shadows-box-ahead';
import { setBlendOfThree } from './sky-light';

export interface LightsDependencies {
  scene: Scene;
  renderer: WebGLRenderer;
  /** The player's camera. */
  camera: Camera;
}

export interface LightsFrame {
  /** The unit vector towards the sun. */
  sunDirection: Vector3;
  /** The unit vector towards the moon. */
  moonDirection: Vector3;
  /** 0 at night to 1 in full day. */
  daylight: number;
  /** 0 by day to 1 at night. */
  night: number;
  /** The sun's height above the horizon, in radians. */
  sunElevation: number;
  /** Red, green, blue. */
  sunColour: readonly [number, number, number];
  /** How much of the sun (by night, the moon) gets through the clouds to the camera, 0 to 1. */
  sunThrough: number;
}

export interface Lights {
  /** The one lamp in the sky, which casts the shadows: the sun's by day and the moon's by night. */
  skyLamp: DirectionalLight;
  update(frame: LightsFrame): void;
  /**
   * No shadows from now on, for a phone too slow for them. (Not by the lamp's own `castShadow`: with that off
   * three.js builds every lit shader anew, as with a lamp fewer.)
   */
  dropShadows: () => void;
  /**
   * A switch for comparing: the shadows redrawn for every twelfth of a degree the sun turns, as
   * they once were, and not for every third.
   */
  readonly redrawsShadowsFinely: boolean;
  redrawShadowsFinely(isFine: boolean): void;
  /** How many times the shadows' picture has been asked to be drawn afresh, for the debug panel. */
  readonly timesShadowsDrawn: number;
  /** The box the shadows are drawn in, as it is about to be, or was last. */
  readonly shadowsBox: ShadowsBox;
}

const { shadows, hemisphere, sun, moon: moonConfig } = lightsConfig;

// One lamp serves for the sun and the moon, so that the moon throws shadows too and no shader lights by two
// lamps. The sun's light has gone before the night is a fifth come (it is under the horizon), and the moon's
// comes in from `moon.shinesFromNight`: the lamp is dark when it changes sides. It is never switched off: three.js
// builds every lit shader anew for a scene with one lamp fewer, which on a phone is a long stumble at dusk.
export function createLights({ scene, renderer, camera }: LightsDependencies): Lights {
  // (Colours and strengths are set afresh every frame.)
  const hemisphereLight = new HemisphereLight(0xffffff, 0x9a8a66, 0.8);
  scene.add(hemisphereLight);
  const skyLamp = new DirectionalLight(0xffffff, 1);
  scene.add(skyLamp);
  scene.add(skyLamp.target);
  skyLamp.castShadow = true;
  skyLamp.shadow.mapSize.set(shadows.mapSize, shadows.mapSize);
  skyLamp.shadow.bias = shadows.bias;
  renderer.shadowMap.autoUpdate = false;

  const creeping = createCreepingShadows(skyLamp, renderer);

  const boxMiddle = new Vector3();

  function updateSkyLamp(frame: LightsFrame, isMoons: boolean): void {
    const { daylight, night, sunElevation, sunThrough } = frame;
    const throughCloud = sun.cloudFloor + sun.cloudRange * sunThrough;
    if (isMoons) {
      skyLamp.color.setHex(moonConfig.colour);
      skyLamp.intensity =
        moonConfig.strengthAtNight *
        smoothstep(moonConfig.shinesFromNight, 1, night) *
        smoothstep(0, moonConfig.fullStrengthAbove, frame.moonDirection.y) *
        throughCloud;
    } else {
      const sunShows = 1 - night;
      const boost =
        1 +
        sun.lowSunBoost *
          (1 - smoothstep(sun.boostFullElevation, sun.boostGoneElevation, sunElevation));
      const fadeIn = clamp(sunElevation * sun.fadeInSlope + sun.fadeInOffset, 0, 1);
      skyLamp.color.setRGB(frame.sunColour[0], frame.sunColour[1], frame.sunColour[2]);
      // The sun is warm and strong and the sky fills the shade with blue, so shade is clearly cooler than
      // sunlit ground.
      skyLamp.intensity =
        sunShows * (sun.base + sun.dayRange * daylight) * boost * fadeIn * throughCloud;
    }
  }

  function updateShadows(lampDirection: Vector3): void {
    const isLive = skyLamp.castShadow && skyLamp.intensity > sun.shadowsAbove;
    const half = halfWidthOfBox(camera.position.y, creeping.halfWidth);
    placeBoxAhead(camera, half, boxMiddle);
    creeping.follow(lampDirection, isLive, half, boxMiddle);
    skyLamp.target.position.copy(boxMiddle);
    skyLamp.position.copy(lampDirection).multiplyScalar(shadows.reachExtra).add(boxMiddle);
  }

  function updateAmbientLight(frame: LightsFrame): void {
    const { daylight, night, sunThrough } = frame;
    const sunShows = 1 - night;
    const { skyInLowSun, skyByDay, skyAtNight } = hemisphere;
    const { groundInLowSun, groundByDay, groundAtNight } = hemisphere;
    setBlendOfThree(hemisphereLight.color, skyInLowSun, skyByDay, daylight, skyAtNight, night);
    setBlendOfThree(
      hemisphereLight.groundColor,
      groundInLowSun,
      groundByDay,
      daylight,
      groundAtNight,
      night,
    );
    hemisphereLight.intensity =
      (hemisphere.base +
        hemisphere.dayShare *
          (1 - hemisphere.nightDimming * night) *
          (hemisphere.dayFloor + hemisphere.dayRange * daylight) +
        hemisphere.eveningGlow * (1 - daylight) * sunShows) *
      (hemisphere.cloudFloor + hemisphere.cloudRange * sunThrough);
  }

  return {
    skyLamp,
    update(frame) {
      const isMoons = frame.night > moonConfig.shinesFromNight;
      updateSkyLamp(frame, isMoons);
      updateShadows(isMoons ? frame.moonDirection : frame.sunDirection);
      updateAmbientLight(frame);
    },
    dropShadows: creeping.stop,
    get redrawsShadowsFinely() {
      return creeping.turnsBetween === shadows.turnsBetweenOnceWas;
    },
    redrawShadowsFinely(isFine) {
      creeping.turnsBetween = isFine ? shadows.turnsBetweenOnceWas : shadows.turnsBetween;
    },
    get timesShadowsDrawn() {
      return creeping.timesDrawn;
    },
    shadowsBox: creeping.box,
  };
}
