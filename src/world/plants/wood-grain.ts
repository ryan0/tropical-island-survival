import type { MeshLambertMaterial, Texture } from 'three';

/**
 * Has a material's colour multiplied by a picture of bare wood's grain, laid along the thing's
 * own length (its x) and round it by the way each part of it faces: for a scanned limb, whose
 * own picture is cut down to what a page can carry and goes soft a step away ("blurred... like
 * crumpled paper or rock, with no grain running along the limb", a blind judge, 8 December
 * 2026). The grain runs on at any nearness, since it is laid again and again; the limb's own
 * picture gives its patches, its knots and its broken ends.
 *
 * `grain` is laid `round` times round the limb and `alongAMetre` times a metre along it, and
 * its mean lightness is `mean` (0 to 1), which the multiplying takes out again. Where the limb
 * faces straight down the grain begins again round it: in the sand. `name` must differ for
 * every material this is called on (leaf-light.ts).
 */
export function grainedAlongItsLength(
  material: MeshLambertMaterial,
  grain: Texture,
  { round, alongAMetre, mean }: { round: number; alongAMetre: number; mean: number },
  name: string,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => name;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    shader.uniforms.uGrain = { value: grain };
    shader.vertexShader =
      'varying vec2 vGrainUv;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          `vGrainUv = vec2( atan( normal.z, normal.y ) * ${(round / (2 * Math.PI)).toFixed(4)}, position.x * ${alongAMetre.toFixed(3)} );`,
        ].join('\n'),
      );
    shader.fragmentShader =
      'uniform sampler2D uGrain;\nvarying vec2 vGrainUv;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        [
          '#include <map_fragment>',
          `diffuseColor.rgb *= texture2D( uGrain, vGrainUv ).rgb * ${(1 / mean).toFixed(3)};`,
        ].join('\n'),
      );
  };
  return material;
}
