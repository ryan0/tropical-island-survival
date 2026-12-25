import { MeshLambertMaterial, type IUniform } from 'three';
import { changeShader } from '../../core/changed-shaders';
import { glslFloat } from '../../shaders/defines';
import { patched } from '../../shaders/patched';
import { crabsConfig } from './crabs-config';
import { seenByNight } from '../seen-by-night';

// The crabs' legs step in the shader: a corner of a leg goes with its foot, which swings out and
// back along the way the crab runs, off the ground on the way there and standing on the way back.
// (Each crab was one still shape that slid over the sand.)

const { swing, lift, sway } = crabsConfig.step;
const POSITION_OF_VERTEX = '#include <begin_vertex>';

/** `aStride` of each crab: where it is in its step, in radians, and how far it steps, 0 at rest to 1. */
export function createCrabMaterial(uNight: IUniform): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  changeShader(material, (shader) => {
    shader.vertexShader = `attribute vec2 aStep;
attribute vec2 aStride;
${patched(
  shader.vertexShader,
  POSITION_OF_VERTEX,
  `${POSITION_OF_VERTEX}
  float inStep = aStride.x + aStep.y;
  transformed.z += aStride.y * aStep.x * ${glslFloat(swing)} * sin(inStep);
  transformed.y += aStride.y * aStep.x * ${glslFloat(lift)} * max(cos(inStep), 0.0);
  transformed.y += aStride.y * (1.0 - aStep.x) * ${glslFloat(sway)} * sin(2.0 * aStride.x);`,
)}`;
  });
  return seenByNight(material, uNight);
}
