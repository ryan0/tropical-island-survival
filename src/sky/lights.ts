import {
  DirectionalLight,
  HemisphereLight,
  Vector3,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { lengthOfSides, mix, smoothstep } from '../core/maths';
import type { ShadowsBox } from '../world/gathered-instances';
import { createCreepingShadows } from './creeping-shadows';
import { lightsConfig } from './lights-config';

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
  /**
   * The one lamp in the sky, which casts the shadows: the sun's by day and the moon's by night. The
   * automatic quality steps turn its shadows off on a slow phone.
   */
  skyLamp: DirectionalLight;
  update(frame: LightsFrame): void;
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

// Shadows are drawn into a picture (the shadow map) of a square box of the world. On foot the box is 96 m across
// and sits ahead of the camera, where you are looking, so a dot of the map is under 5 cm and palm fronds throw
// sharp dappled shade. The higher the camera, the bigger the box, up to the whole island seen from the air.
// Nothing that casts a shadow moves, so the picture is only redrawn when it has to be: when the box must move
// (in steps of whole dots, so shadows never shimmer) or change size, or when the sun has turned far enough; and
// between two drawings the shadows go by degrees from the one to the other (creeping-shadows.ts).
//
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

  const cameraLook = new Vector3();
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
      const fadeIn = Math.max(0, Math.min(1, sunElevation * sun.fadeInSlope + sun.fadeInOffset));
      skyLamp.color.setRGB(frame.sunColour[0], frame.sunColour[1], frame.sunColour[2]);
      // The sun is warm and strong and the sky fills the shade with blue, so shade is clearly cooler than
      // sunlit ground.
      skyLamp.intensity =
        sunShows * (sun.base + sun.dayRange * daylight) * boost * fadeIn * throughCloud;
    }
  }

  function halfWidthWanted(): number {
    return shadows.halfWidthAtGround + camera.position.y * shadows.halfWidthPerMetreOfHeight;
  }

  function boxHalfWidth(): number {
    const wanted = halfWidthWanted();
    const sizes = shadows.boxHalfWidths;
    let size = 0;
    while (size < sizes.length - 1 && sizes[size] < wanted) size++;
    const half = sizes[size];
    const drawnHalfWidth = creeping.halfWidth;
    if (drawnHalfWidth === 0 || half === drawnHalfWidth) return half;
    const sizeDrawn = (sizes as readonly number[]).indexOf(drawnHalfWidth);
    const nearer = sizes[Math.min(size, sizeDrawn)];
    return Math.abs(wanted - nearer) < shadows.sizeSlack ? drawnHalfWidth : half;
  }

  // On the ground ahead of the camera: where the view meets the ground, but no further than a share of the
  // half-width.
  function placeBoxAhead(half: number): void {
    const position = camera.position;
    camera.getWorldDirection(cameraLook);
    const alongGround = lengthOfSides(cameraLook.x, cameraLook.z);
    const ahead = Math.min(
      half * shadows.furthestAheadShare,
      cameraLook.y < shadows.lookDownLimit
        ? (position.y * alongGround) / -cameraLook.y
        : shadows.skyReach,
    );
    const hasDirection = alongGround > shadows.flatLookLimit;
    boxMiddle.set(
      position.x + (hasDirection ? (cameraLook.x / alongGround) * ahead : 0),
      0,
      position.z + (hasDirection ? (cameraLook.z / alongGround) * ahead : 0),
    );
  }

  function updateShadows(lampDirection: Vector3): void {
    const isLive = skyLamp.castShadow && skyLamp.intensity > sun.shadowsAbove;
    const half = boxHalfWidth();
    placeBoxAhead(half);
    creeping.follow(lampDirection, isLive, half, boxMiddle);
    skyLamp.target.position.copy(boxMiddle);
    skyLamp.position.copy(lampDirection).multiplyScalar(shadows.reachExtra).add(boxMiddle);
  }

  function updateAmbientLight(frame: LightsFrame): void {
    const { daylight: d, night, sunThrough } = frame;
    const sunShows = 1 - night;
    const sky = hemisphere.skyInLowSun;
    const skyDay = hemisphere.skyByDay;
    const ground = hemisphere.groundInLowSun;
    const groundDay = hemisphere.groundByDay;
    const skyNight = hemisphere.skyAtNight;
    const groundNight = hemisphere.groundAtNight;
    hemisphereLight.color.setRGB(
      mix(mix(sky[0], skyDay[0], d), skyNight[0], night),
      mix(mix(sky[1], skyDay[1], d), skyNight[1], night),
      mix(mix(sky[2], skyDay[2], d), skyNight[2], night),
    );
    hemisphereLight.groundColor.setRGB(
      mix(mix(ground[0], groundDay[0], d), groundNight[0], night),
      mix(mix(ground[1], groundDay[1], d), groundNight[1], night),
      mix(mix(ground[2], groundDay[2], d), groundNight[2], night),
    );
    hemisphereLight.intensity =
      (hemisphere.base +
        hemisphere.dayShare *
          (1 - hemisphere.nightDimming * night) *
          (hemisphere.dayFloor + hemisphere.dayRange * d) +
        hemisphere.eveningGlow * (1 - d) * sunShows) *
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
