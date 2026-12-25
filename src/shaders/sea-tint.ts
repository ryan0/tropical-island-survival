import { seaConfig } from '../sea/sea-config';
import { CAUSTICS_BRIGHTEST } from './caustics-texture';
import { glslFloat } from './defines';

/** The shared uniforms that shared/seatint.glsl reads: a material whose shader includes it hands them on. */
export const SEA_TINT_UNIFORMS = [
  'uSeaLevel',
  'uUnderWater',
  'uDebugMode',
  'uDaylight',
  'uTime',
  'uWind',
  'uLightNetShare',
  'uBodyFoot',
  'uBodyHead',
  'uOwnShadowShare',
  'uSunDirection',
  'uWakeSteps',
  'uWakeWays',
  'uWader',
  'uWakeShare',
  'uDetail',
  'uCaustics',
] as const;

/** And the defines it needs. */
export const SEA_TINT_DEFINES = {
  CAUSTICS_BRIGHTEST: glslFloat(CAUSTICS_BRIGHTEST),
  WAKE_STEPS: String(seaConfig.wake.steps),
};
