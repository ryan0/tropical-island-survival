import type { MeshLambertMaterial, Texture } from 'three';
import type { Rgb } from '../../core/maths';

/**
 * A palm's foot is a band of root stubs: its roots break out of the bole by the hundred in its
 * last hand's breadth above the sand, and the bark ends over them in a ragged edge. Ours had
 * bark to the ground and met it on "one clean, continuous, hard outline" (every judge of the
 * trees' feet, 8 December 2026), "such a clear line with the ground" (Ryan, the same day).
 *
 * The stubs are a picture's, from a photograph of a real foot, and the trunk's own shape is as
 * it was: where the bark gives way to them is decided dot by dot, by how far over the ground
 * the dot is in the trunk's own model, higher in the bark's cracks than on its plates and along
 * an edge that wanders round the trunk. (One height all round was "a damp stain or scorch mark".)
 *
 * The same band in one tone of the ground's, on the other trees' barks, a fallen trunk and the
 * driftwood, lost its blind round: a root lies within a hand's breadth of the ground along all
 * its length and went "charred" from end to end, and on a log "the yellow band gained nothing".
 */
export interface RootStubs {
  picture: Texture;
  /** It is laid so many times round the trunk for each time the bark's own picture is. */
  round: number;
  /** And once up every so many metres. */
  tall: number;
  /** The ground's height in the trunk's own model (m). */
  groundAt: number;
  /** The stubs are all there at the ground and gone by so far over it (m). */
  goneBy: number;
  /** How much higher they show in the bark's darkest crack than on its lightest plate (m). */
  higherInCracks: number;
  /** How much higher or lower their edge wanders round the trunk (m). */
  wanders: number;
  /** What the picture's colours are multiplied by. */
  tone: Rgb;
  /** How much of the bark's colour they take at the ground, 0 to 1. */
  share: number;
}

const OVER_THE_GROUND = 'vOverTheGround';

/**
 * Has a trunk's material draw its foot so. `barksMean` is its bark picture's mean lightness,
 * 0 to 1. It is added to whatever the material's shader already is, and to its shader's name.
 */
export function wearingRootStubs<Bark extends MeshLambertMaterial>(
  material: Bark,
  stubs: RootStubs,
  barksMean: number,
): Bark {
  const { picture, round, tall, groundAt, goneBy, higherInCracks, wanders, tone, share } = stubs;
  const patchBefore = material.onBeforeCompile.bind(material);
  const nameBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () =>
    `${nameBefore()}, root stubs ${round} round and ${tall} tall from ${groundAt} to ${goneBy}, ${higherInCracks} in cracks, wandering ${wanders}, ${tone.join(' ')} by ${share} of ${barksMean}`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    shader.uniforms.uRootStubs = { value: picture };
    shader.vertexShader =
      `varying float ${OVER_THE_GROUND};\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          // (in the trunk's own model, before it is placed)
          `${OVER_THE_GROUND} = position.y - ${groundAt.toFixed(3)};`,
        ].join('\n'),
      );
    shader.fragmentShader =
      `varying float ${OVER_THE_GROUND};\nuniform sampler2D uRootStubs;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        [
          // (Before the trunk's tint and its corners' shades are in its colour: the stubs are
          // in the foot's shade as the bark is. Put in after them, they were a bright sock.)
          '#ifdef USE_MAP',
          // (read before anything is decided by it: docs/DEVICE_NOTES.md)
          ` vec3 rootStubs = vec3( ${tone.map((part) => part.toFixed(3)).join(', ')} ) * texture2D( uRootStubs, vec2( vUv.y * ${round.toFixed(3)}, ${OVER_THE_GROUND} * ${(1 / tall).toFixed(3)} ) ).rgb;`,
          // (1 where the bark's picture is at its mean, less in a crack)
          ` float barksOwnLight = min( 2.0, dot( texelColor.rgb, vec3( 0.3333 ) ) / ${Math.max(0.01, barksMean).toFixed(4)} );`,
          // (the edge goes up and down round the trunk, broadly and finely, by where the
          // bark's picture is laid)
          ' float edgeWanders = sin( vUv.x * 1.571 + 0.9 ) + sin( vUv.y * 2.356 + 2.3 ) + 0.7 * sin( vUv.x * 23.0 + 1.1 ) * sin( vUv.y * 31.0 + 0.4 ) + 0.4 * sin( ( vUv.x + vUv.y ) * 67.0 ) + 0.3 * sin( vUv.x * 151.0 - vUv.y * 113.0 );',
          ` float stubsShow = 1.0 - smoothstep( 0.0, ${goneBy.toFixed(3)}, ${OVER_THE_GROUND} - ( 1.0 - barksOwnLight ) * ${higherInCracks.toFixed(3)} - edgeWanders * ${(wanders / 2).toFixed(3)} );`,
          ` diffuseColor.rgb = mix( diffuseColor.rgb, rootStubs, stubsShow * ${share.toFixed(2)} );`,
          '#endif',
          '#include <color_fragment>',
        ].join('\n'),
      );
  };
  return material;
}
