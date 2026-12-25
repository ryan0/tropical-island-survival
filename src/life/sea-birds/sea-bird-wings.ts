import { DoubleSide, MeshLambertMaterial, type IUniform, type Shader } from 'three';
import { glslFloat } from '../../shaders/defines';
import { lightLeavesFromBothSides } from '../../world/plants/leaf-light';
import { seaBirdsConfig } from './sea-birds-config';
import type { WingHinges } from './sea-bird-shapes';
import { seenByNight } from '../seen-by-night';

// A bird's wings beat in the shader. Each is a sheet that bends at two hinges, the shoulder and
// the wrist: the arm goes up and down, and the hand beyond the wrist comes after it, drooping on
// the way up and swept back.

const NORMAL_OF_VERTEX = '#include <beginnormal_vertex>';
const POSITION_OF_VERTEX = '#include <begin_vertex>';

/** A folded wing (m): where along the bird it begins, how long the open one is and the share of that it keeps, and how it lies on the body. */
const FOLDED = { from: 0.06, length: 0.37, shorter: 0.64, height: 0.012, deep: 0.5, wide: 0.036 };

/**
 * `aBeat` of each bird: how far its arms are raised over level, how much further its hands are
 * raised than its arms (radians), how far back the hands are swept (metres for each metre out), and 0 with
 * its wings open to 1 with them folded.
 */
export function createSeaBirdMaterial(
  name: string,
  hinges: WingHinges,
  uNight: IUniform,
): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader: Shader) => {
    for (const chunk of [NORMAL_OF_VERTEX, POSITION_OF_VERTEX]) {
      if (!shader.vertexShader.includes(chunk)) {
        throw new Error(`three.js's Lambert shader has no "${chunk}"`);
      }
    }
    shader.vertexShader = `attribute float aWing;
attribute vec4 aBeat;
${shader.vertexShader
  .replace(
    NORMAL_OF_VERTEX,
    `${NORMAL_OF_VERTEX}
  float isWing = abs(aWing);
  float fromBody = abs(position.z);
  float onHand = max(fromBody - ${glslFloat(hinges.wrist)}, 0.0);
  float onArm = min(fromBody, ${glslFloat(hinges.wrist)}) - ${glslFloat(hinges.shoulder)};
  float handAngle = aBeat.x + aBeat.y;
  // (at the wrist itself the wing faces halfway between the two)
  float facesBy = mix(aBeat.x, handAngle, smoothstep(-0.05, 0.05, fromBody - ${glslFloat(hinges.wrist)}));
  vec3 wingNormal = vec3(normal.x, normal.y * cos(facesBy), -aWing * normal.y * sin(facesBy));
  // (folded, it lies against the bird's side)
  wingNormal = mix(wingNormal, vec3(0.0, 0.45 * normal.y, 0.89 * aWing), aBeat.w);
  objectNormal = mix(objectNormal, wingNormal, isWing);`,
  )
  .replace(
    POSITION_OF_VERTEX,
    `${POSITION_OF_VERTEX}
  float raised = sin(aBeat.x) * onArm + sin(handAngle) * onHand;
  float reaches = ${glslFloat(hinges.shoulder)} + cos(aBeat.x) * onArm + cos(handAngle) * onHand;
  transformed.y += isWing * raised;
  transformed.z = mix(transformed.z, aWing * reaches, isWing);
  transformed.x -= isWing * aBeat.z * onHand;
  // Folded, it runs back from the shoulder along the bird's side, over the tail, what was its front edge uppermost.
  float alongWing = onArm + onHand;
  float backEnd = clamp(alongWing / ${glslFloat(FOLDED.length)}, 0.0, 1.0);
  vec3 folded = vec3(
    ${glslFloat(FOLDED.from)} - ${glslFloat(FOLDED.shorter)} * alongWing,
    ${glslFloat(FOLDED.height)} + ${glslFloat(FOLDED.deep)} * position.x,
    aWing * (mix(${glslFloat(FOLDED.wide)}, 0.008, backEnd) - 0.25 * position.x));
  transformed = mix(transformed, folded, isWing * aBeat.w);`,
  )}`;
  };
  return lightLeavesFromBothSides(
    seenByNight(material, uNight),
    name,
    seaBirdsConfig.lightThroughWings,
  );
}
