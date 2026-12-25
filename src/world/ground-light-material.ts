import {
  CustomBlending,
  DstColorFactor,
  MeshLambertMaterial,
  OneFactor,
  SrcColorFactor,
  ZeroFactor,
  type IUniform,
  type Shader,
} from 'three';

// For what lies on the ground and only changes how much light the ground takes: a footprint, the
// shade of something that moves. It is a card laid on the ground that multiplies what is drawn there
// already, so it is as much darker or lighter as the ground is, by day, by night and in a shadow.
// It stands in three.js's Lambert shader, for that knows the lamp's light and the sky's as they fall there.

/** three.js 0.128's Lambert shader: where it has the vertex's normal, and where it adds up the light on a dot. */
const NORMAL_OF_VERTEX = '#include <beginnormal_vertex>';
const LIGHT_ADDED_UP =
  'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
/** What changes the ground by less than this is not drawn: a card has no outline. */
const NOTHING_TO_SEE = 0.008;

function changed(shader: string, from: string, to: string): string {
  if (!shader.includes(from)) throw new Error(`three.js's Lambert shader has no "${from}"`);
  return shader.replace(from, () => to);
}

export interface GroundLightShader {
  uniforms: Record<string, IUniform>;
  defines: Record<string, string>;
  /** What the vertex shader declares, and what it does. The card's normal is its own up. */
  vertexDeclarations: string;
  vertexShader: string;
  /**
   * Has `vec3 changedLight(vec3 fromLamp, vec3 fromSky)`: what the ground is to be multiplied by, given
   * how much of the lamp's light, its shadows taken off, and of the sky's falls on it here.
   */
  fragmentShader: string;
}

export function createGroundLightMaterial(shaders: GroundLightShader): MeshLambertMaterial {
  const { uniforms, defines, vertexDeclarations, vertexShader, fragmentShader } = shaders;
  const material = new MeshLambertMaterial({
    // (twice what is written times what is there: so that a card may lighten the ground too)
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: SrcColorFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    transparent: true,
    depthWrite: false,
    // The ground has taken the air's haze already; and a card is no part of the picture of what is
    // under the sea (sea/under-water-picture.ts).
    fog: false,
    // Drawn on the ground it lies on, never behind it.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.defines = defines;
  // (three.js tells programs apart by the text of the function below, which is the same for all of these)
  material.customProgramCacheKey = () => vertexShader + fragmentShader;
  material.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      vertexDeclarations +
      changed(
        shader.vertexShader,
        NORMAL_OF_VERTEX,
        `vec3 objectNormal = vec3(0.0, 1.0, 0.0);\n${vertexShader}`,
      );
    shader.fragmentShader = changed(
      changed(shader.fragmentShader, 'void main() {', `${fragmentShader}\nvoid main() {`),
      LIGHT_ADDED_UP,
      `vec3 changes = changedLight(reflectedLight.directDiffuse, reflectedLight.indirectDiffuse);
  vec3 changedBy = abs(changes - 1.0);
  if (max(changedBy.r, max(changedBy.g, changedBy.b)) < ${String(NOTHING_TO_SEE)}) discard;
  vec3 outgoingLight = 0.5 * multipliedOnTheScreen(changes);`,
    );
  };
  return material;
}
