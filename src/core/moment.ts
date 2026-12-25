import type { PerspectiveCamera, Vector3 } from 'three';
import type { LightOfDay, SkyLightUniforms } from '../sky/sky-light';

/**
 * The moment a frame is drawn for. There is one of it, filled in as the frame goes by whatever knows each
 * thing (main.ts), and handed to every system, which asks for as much of it as it reads. (A frame may
 * allocate nothing.)
 */
export interface Moment {
  /** When the program began on the frame, by `performance.now()`. */
  begunAt: number;
  /** Seconds since the island was built. */
  sinceStart: number;
  /** Seconds by the clock the waves run by: the same, but that it stands still while a test takes its pictures. */
  time: number;
  /** The true time since the last frame, and as much of it as the scene is taken on by. */
  realSeconds: number;
  dt: number;
  isClockStopped: boolean;

  /** Where the eye is, in metres. */
  readonly cameraPosition: Vector3;
  /** For tests: a pose the camera takes whatever the player does: x, y, z, yaw, pitch. */
  cameraOverride: readonly [number, number, number, number, number] | undefined;
  /** For tests: the groundswell while the clock stands still, as a share of an ordinary day's. */
  groundswellOverride: number | undefined;
  /** How far the waves an eye afloat rides have lifted it, in metres: nought for one that stands or flies. */
  eyeLiftedByWaves: number;
  isCameraUnderWater: boolean;

  /** The size of the view in CSS pixels, and the dots to each. */
  viewWidth: number;
  viewHeight: number;
  pixelRatio: number;

  /** The unit vectors towards the sun and the moon. */
  readonly sunDirection: Vector3;
  readonly moonDirection: Vector3;
  /** The sun's height above the horizon, in radians. */
  sunElevation: number;
  /** Red, green, blue. */
  readonly sunColour: readonly [number, number, number];
  /** 0 at night to 1 in full day, and the other way about. */
  daylight: number;
  night: number;
  /** How much of the sun (by night, the moon) gets through the clouds to the camera, 0 to 1. */
  sunThrough: number;
  /** The wind's strength, 0 to 1. */
  wind: number;

  /** A debug switch: with the sea drained there is none, and the camera is never under water. */
  isSeaDrained: boolean;
}

export function createMoment(
  camera: PerspectiveCamera,
  uniforms: Pick<SkyLightUniforms, 'uSunDirection' | 'uMoonDirection'>,
  light: Pick<LightOfDay, 'sunColour'>,
): Moment {
  return {
    begunAt: 0,
    sinceStart: 0,
    time: 0,
    realSeconds: 0,
    dt: 0,
    isClockStopped: false,
    cameraPosition: camera.position,
    cameraOverride: undefined,
    groundswellOverride: undefined,
    eyeLiftedByWaves: 0,
    isCameraUnderWater: false,
    viewWidth: 0,
    viewHeight: 0,
    pixelRatio: 1,
    sunDirection: uniforms.uSunDirection.value,
    moonDirection: uniforms.uMoonDirection.value,
    sunElevation: 0,
    sunColour: light.sunColour,
    daylight: 1,
    night: 0,
    sunThrough: 1,
    wind: 0,
    isSeaDrained: false,
  };
}
