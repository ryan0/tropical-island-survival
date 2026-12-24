import type { MeshLambertMaterial } from 'three';

/** How a picture of bark is laid along and round a trunk (`barkLaidWithoutRepeating`). */
export interface BarkLaying {
  /** Names its shader. */
  name: string;
  /** The picture's mean brightness, 0 to 1 (`meanBrightness`). */
  mean: number;
  /**
   * The picture read again broadly (so many times its usual laying, across it and down it) and
   * `blurred` by so many halvings of it, for a trunk's lighter and darker stretches, mixed in by
   * its share. Left sharp (0), it is broad bark over the fine, which is still seen from where the
   * fine has run together: a trunk of fine bark alone turned to plain skin ten paces off, "a bit
   * too noticeable when moving closer or further" (Ryan, 24 December 2026). A bark that is
   * even in its picture has none to speak of (Pisonia's strays by a sixtieth over a hand's
   * breadth, and its trunks were putty): `deepened` is how many times further from the mean it is
   * drawn, and `stain` what the darkest stretches are multiplied by besides, the green of what
   * grows on old bark in the shade.
   */
  broad: {
    across: number;
    down: number;
    blurred: number;
    share: number;
    deepened?: number;
    stain?: readonly [red: number, green: number, blue: number];
  };
  /**
   * A palm's rings are drawn a little closer here and wider there: moved across the picture by
   * up to this share of its width, over so much of it. None if left out.
   */
  ringsVary?: { by: number; over: number };
  /**
   * Whether the material also draws what is not bark, flagged by a texture coordinate under -0.5
   * across: the coconuts under a palm's crown, which take the picture's mean and their own colour.
   */
  hasNuts?: boolean;
  /** How much of the lamp's light the pale ground throws back up on a trunk, for each colour of it. */
  offTheGround: readonly [red: number, green: number, blue: number];
}

/** three.js's Lambert shader's line that gives a dot the light from everywhere but the lamp. */
const THE_LIGHT_FROM_ALL_ROUND =
  'reflectedLight.indirectDiffuse *= BRDF_Diffuse_Lambert( diffuseColor.rgb );';

/** How bright a picture is on the whole, 0 to 1. */
export function meanBrightness(picture: HTMLCanvasElement): number {
  const context = picture.getContext('2d');
  if (context === null) throw new Error('the picture cannot be read');
  const dots = context.getImageData(0, 0, picture.width, picture.height).data;
  let sum = 0;
  for (let i = 0; i < dots.length; i += 4) sum += dots[i] + dots[i + 1] + dots[i + 2];
  return sum / ((dots.length / 4) * 3 * 255);
}

/**
 * A picture laid along a trunk again and again shows that it is: the same crack at the same place
 * on every tree, and up each one like the rungs of a ladder. So each tree's bark begins at a
 * place of its own along and round; the picture is read once more, broadly and blurred, for the
 * lighter and darker stretches a real trunk has; and a palm's rings are drawn a little closer
 * here and wider there. (A palm's was read finely too, for grain: the rings came out at a third
 * their size between the true ones, like the grain of sawn timber.)
 */
export function barkLaidWithoutRepeating(
  material: MeshLambertMaterial,
  { name, mean, broad, ringsVary, hasNuts = false, offTheGround }: BarkLaying,
): MeshLambertMaterial {
  material.customProgramCacheKey = () => name;
  material.onBeforeCompile = (shader) => {
    if (!shader.fragmentShader.includes(THE_LIGHT_FROM_ALL_ROUND))
      throw new Error(`${name}: the line that adds the sky's light is not where it was`);
    shader.vertexShader =
      (hasNuts ? 'varying float vIsNut;\n' : '') +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        [
          '#include <uv_vertex>',
          ...(hasNuts ? ['vIsNut = step( uv.x, -0.5 );'] : []),
          '#ifdef USE_INSTANCING',
          ' vUv += fract( vec2( dot( instanceMatrix[3].xz, vec2( 0.37, 0.11 ) ), dot( instanceMatrix[3].xz, vec2( 0.23, 0.71 ) ) ) );',
          '#endif',
          // (the rings a little closer here and wider there up the trunk, so that the picture's
          // coming round again keeps no beat)
          ...(ringsVary === undefined
            ? []
            : [
                `vUv.x += ${ringsVary.by.toFixed(2)} * sin( vUv.x * ${ringsVary.over.toFixed(2)} );`,
              ]),
        ].join('\n'),
      );
    shader.fragmentShader =
      (hasNuts ? 'varying float vIsNut;\n' : '') +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          [
            'vec4 texelColor = texture2D( map, vUv );',
            // (read before anything is decided by them: docs/DEVICE_NOTES.md)
            `float broadBark = dot( texture2D( map, vUv * vec2( ${broad.across.toFixed(3)}, ${broad.down.toFixed(3)} ) + 0.37, ${broad.blurred.toFixed(1)} ).rgb, vec3( 0.3333 ) ) / ${mean.toFixed(4)};`,
            ...(broad.deepened === undefined
              ? []
              : [
                  `broadBark = clamp( 1.0 + ${broad.deepened.toFixed(1)} * ( broadBark - 1.0 ), 0.5, 1.3 );`,
                ]),
            ...(broad.stain === undefined
              ? []
              : [
                  `texelColor.rgb *= mix( vec3( 1.0 ), vec3( ${broad.stain.join(', ')} ), smoothstep( 0.85, 0.6, broadBark + 1.6 * ( dot( texelColor.rgb, vec3( 0.3333 ) ) / ${mean.toFixed(4)} - 1.0 ) ) );`,
                ]),
            `texelColor.rgb *= mix( 1.0, broadBark, ${broad.share.toFixed(2)} );`,
            ...(hasNuts
              ? [`texelColor.rgb = mix( texelColor.rgb, vec3( ${mean.toFixed(4)} ), vIsNut );`]
              : []),
            'diffuseColor *= texelColor;',
          ].join('\n'),
        )
        .replace(
          THE_LIGHT_FROM_ALL_ROUND,
          [
            '#if NUM_DIR_LIGHTS > 0',
            ` reflectedLight.indirectDiffuse += directionalLights[ 0 ].color * vec3( ${offTheGround.map((part) => (Math.PI * part).toFixed(3)).join(', ')} );`,
            '#endif',
            THE_LIGHT_FROM_ALL_ROUND,
          ].join('\n'),
        );
  };
  return material;
}
