import type { IUniform, MeshLambertMaterial, Shader } from 'three';
import { glslFloat } from '../shaders/defines';

// An animal's colours by night. The moon's light is blue, and brown paint gives little of it back: a
// crab in the light the sand has was near black on it. An eye in the dark sees no colours, only how
// pale a thing is; so by night an animal is as pale as it is by day, and of the light's own colour.

const PAINT_IS_KNOWN = '#include <color_fragment>';
/** How much of its colours the night takes, and how much paler than its paint an animal seems, for its paleness is a dark-adapted eye's. */
const COLOURS_LOST = 0.85;
const SEEMS_PALER = 1.3;

/** `uNight` is the uniform every shader shares: 0 by day to 1 at night. */
export function seenByNight(material: MeshLambertMaterial, uNight: IUniform): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader: Shader, renderer) => {
    patchBefore(shader, renderer);
    if (!shader.fragmentShader.includes(PAINT_IS_KNOWN)) {
      throw new Error(`three.js's Lambert shader has no "${PAINT_IS_KNOWN}"`);
    }
    shader.uniforms.uNight = uNight;
    shader.fragmentShader = `uniform float uNight;
${shader.fragmentShader.replace(
  PAINT_IS_KNOWN,
  `${PAINT_IS_KNOWN}
  float paleness = ${glslFloat(SEEMS_PALER)} * dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(paleness), ${glslFloat(COLOURS_LOST)} * uNight);`,
)}`;
  };
  return material;
}
