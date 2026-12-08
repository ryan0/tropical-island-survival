import type { MeshLambertMaterial, Texture } from 'three';

/**
 * The attribute a shape says where the grain is read with, corner by corner: how far round its
 * own arm the corner is (in turns) and how far along the piece (m).
 */
export const GRAIN = 'grain';

/**
 * Has a material's colour multiplied by a picture of bare wood's grain, laid along the thing's
 * own length and round it by each corner's `grain`: for a scanned limb, whose own picture is
 * cut down to what a page can carry and goes soft a step away ("blurred... like crumpled paper
 * or rock, with no grain running along the limb", a blind judge, 8 December 2026). The grain
 * runs on at any nearness, since it is laid again and again; the limb's own picture gives its
 * patches, its knots and its broken ends.
 *
 * `grain` is laid `round` times round the limb and `alongAMetre` times a metre along it; its
 * mean lightness is `mean` (0 to 1), which the multiplying takes out again; and its cracks
 * darken the wood to `darkestCrack` of its colour at most. `name` must differ for every
 * material this is called on (leaf-light.ts).
 */
export function grainedAlongItsLength(
  material: MeshLambertMaterial,
  grain: Texture,
  {
    round,
    alongAMetre,
    mean,
    darkestCrack,
  }: { round: number; alongAMetre: number; mean: number; darkestCrack: number },
  name: string,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => name;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    shader.uniforms.uGrain = { value: grain };
    shader.vertexShader =
      `attribute vec2 ${GRAIN};\nvarying vec2 vGrainUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          `vGrainUv = ${GRAIN} * vec2( ${round.toFixed(3)}, ${alongAMetre.toFixed(3)} );`,
        ].join('\n'),
      );
    shader.fragmentShader =
      'uniform sampler2D uGrain;\nvarying vec2 vGrainUv;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        [
          '#include <map_fragment>',
          `diffuseColor.rgb *= max( texture2D( uGrain, vGrainUv ).rgb * ${(1 / mean).toFixed(3)}, vec3( ${darkestCrack.toFixed(3)} ) );`,
        ].join('\n'),
      );
  };
  return material;
}
