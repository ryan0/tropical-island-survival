import { Vector4, type MeshLambertMaterial } from 'three';
import { changeShader } from '../../core/changed-shaders';

/** How a picture of bark is laid along and round a trunk (`barkLaidWithoutRepeating`). */
export interface BarkLaying {
  /** The picture's mean brightness, 0 to 1 (`meanBrightness`). */
  mean: number;
  /** See `asLightAsCanBeShown`: a pale bark with a strong grain is held further from white, or the grain's light parts burn out. */
  shownFrom?: readonly [asItIs: number, atMost: number];
  /**
   * The picture read again broadly (so many times its usual laying, across it and down it) and
   * `blurred` by so many halvings of it, for a trunk's lighter and darker stretches, mixed in by
   * its share. Left sharp (0), it is broad bark over the fine, which is still seen from where the
   * fine has run together: a trunk of fine bark alone turned to plain skin ten paces off, "a bit
   * too noticeable when moving closer or further" (Ryan, 24 December 2026). A bark that is
   * even in its picture has none to speak of (Pisonia's first strayed by a sixtieth over a hand's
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
   * The layings climb round the trunk like a screw's thread, each by so much of the picture's
   * height, and wander to a side and back as they go up (by so much of its width, over so much of
   * its height). A picture with a few dark marks in it was else a ladder of them, a rung to each
   * laying, all the way up. (`climbs` times the layings round a trunk must be whole, or there is a
   * line up it where the first meets the last.) Laid square if left out.
   */
  winds?: { climbs: number; wanders: { by: number; over: number } };
  /**
   * Its fine reading is blurred by so many halvings more than the card would choose: a bark of
   * small dark marks on pale skin twinkles from three paces off as the eye walks by. None if left out.
   */
  softened?: number;
  /** An old trunk's foot, where damp and moss have darkened it: over so many metres, to this of its colour, with a ragged edge. None if left out. */
  foot?: { upTo: number; stain: readonly [red: number, green: number, blue: number] };
  /**
   * The scars of boughs it has shed: in each stretch of so many layings up a stem, one with the
   * chance `borne`, so large across and along it (all in layings of the picture; `round` is how
   * many go round). They are worked out and not in the picture, for the same scar at every laying
   * would be a wallpaper's. None if left out.
   */
  scars?: { round: number; apart: number; borne: number; size: readonly [number, number] };
  /**
   * Whether the material also draws what is not bark, flagged by a texture coordinate under -0.5
   * across: the coconuts under a palm's crown, which take the picture's mean and their own colour.
   */
  hasNuts?: boolean;
  /** How much of the lamp's light the pale ground throws back up on a trunk, for each colour of it. */
  offTheGround: readonly [red: number, green: number, blue: number];
}

/**
 * Has a bark be as light as a screen can show: as it is up to the first of `shownFrom` (of 1, a
 * dot's whitest), and from there less and less, to no more than the second. A trunk that faces the
 * sun has two or three times that light, and was a flat cream (over half of a near trunk's dots at
 * noon, three quarters with the sun low), where an eye sees its grain. It is the light that is bent
 * and not the bark's colour, so the grain in it is as strong in the sun as out of it.
 */
function asLightAsCanBeShown([asItIs, atMost]: readonly [number, number]): string {
  return `
vec4 asLightAsCanBeShown( vec4 lightness ) {
  vec4 over = max( lightness - ${asItIs.toFixed(2)}, 0.0 );
  return ( lightness - over + ${(atMost - asItIs).toFixed(2)} * ( 1.0 - exp( - over * ${(1 / (atMost - asItIs)).toFixed(3)} ) ) ) / max( lightness, 0.004 );
}
`;
}

/** Of a bark that says nothing else: only the brightest is held back, and a trunk stays round. (Held to 0.77, a palm's lit side was as its shaded one.) */
const SHOWN_FROM = [0.6, 0.96] as const;

/** three.js's Lambert shader's lines that add its lights up, and the next after them. */
const ONCE_THE_LIGHTS_ARE_ADDED_UP = '#include <envmap_fragment>';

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

const inGlsl = (value: number) => value.toFixed(3);

function stainedAtItsFoot({ upTo, stain }: NonNullable<BarkLaying['foot']>): string {
  return `
 float damp = smoothstep( ${inGlsl(upTo)}, 0.0, vUpFromTheFoot + ${inGlsl(upTo)} * ( 0.9 * ( broadBark - 1.0 ) + 0.5 * ( itsGrain - 1.0 ) ) );
 texelColor.rgb *= mix( vec3( 1.0 ), vec3( ${stain.join(', ')} ) * ( 0.4 + 0.6 * itsGrain ), damp );`;
}

/**
 * A scar is an oval of dark cork, ridged round its middle, with a pale lip where the bark has closed on it, and over it
 * the two dark lines that run down from where the bough's bark met the trunk's.
 */
function scarred({ round, apart, borne, size }: NonNullable<BarkLaying['scars']>): string {
  return `
 float stretchOfIt = floor( vUv.y / ${inGlsl(apart)} );
 vec2 fromScar = vec2(
  mod( vUv.x - ${inGlsl(round)} * fract( stretchOfIt * 0.618 + vTreesOwn ) + ${inGlsl(round / 2)}, ${inGlsl(round)} ) - ${inGlsl(round / 2)},
  vUv.y - ${inGlsl(apart)} * ( stretchOfIt + 0.5 + 0.25 * sin( stretchOfIt * 2.4 + vTreesOwn * 6.283 ) ) ) / vec2( ${size.map(inGlsl).join(', ')} );
 float isBorne = step( fract( stretchOfIt * 0.37 + vTreesOwn * 3.0 ), ${inGlsl(borne)} );
 float awayFromScar = length( fromScar ) + 0.45 * ( itsGrain - 1.0 ) + 0.5 * ( broadBark - 1.0 );
 float inScar = isBorne * smoothstep( 1.0, 0.8, awayFromScar );
 float lipOfIt = isBorne * smoothstep( 0.85, 1.05, awayFromScar ) * smoothstep( 1.5, 1.1, awayFromScar );
 float linesOverIt = isBorne * smoothstep( 0.16, 0.0, abs( fromScar.y - 1.75 + 0.75 * abs( fromScar.x ) + 0.3 * ( itsGrain - 1.0 ) ) ) * smoothstep( 2.2, 0.9, abs( fromScar.x ) );
 texelColor.rgb *= mix( 1.0, 0.24 + 0.3 * itsGrain + 0.09 * sin( awayFromScar * 13.0 + broadBark * 9.0 ), inScar ) * ( 1.0 + 0.16 * lipOfIt ) * ( 1.0 - 0.45 * linesOverIt );`;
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
  {
    mean,
    broad,
    ringsVary,
    winds,
    softened = 0,
    shownFrom = SHOWN_FROM,
    foot,
    scars,
    hasNuts = false,
    offTheGround,
  }: BarkLaying,
): MeshLambertMaterial {
  const softly = softened === 0 ? '' : `, ${softened.toFixed(2)}`;
  return changeShader(material, (shader) => {
    if (!shader.fragmentShader.includes(THE_LIGHT_FROM_ALL_ROUND))
      throw new Error("the line that adds the sky's light is not where it was");
    const passedOn = [
      ...(hasNuts ? ['varying float vIsNut;'] : []),
      ...(foot === undefined ? [] : ['varying float vUpFromTheFoot;']),
      ...(scars === undefined ? [] : ['varying float vTreesOwn;']),
      '',
    ].join('\n');
    shader.vertexShader =
      passedOn +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        [
          '#include <uv_vertex>',
          ...(hasNuts ? ['vIsNut = step( uv.x, -0.5 );'] : []),
          ...(foot === undefined ? [] : ['vUpFromTheFoot = position.y;']),
          ...(scars === undefined ? [] : ['vTreesOwn = 0.0;']),
          '#ifdef USE_INSTANCING',
          ...(scars === undefined
            ? []
            : [' vTreesOwn = fract( dot( instanceMatrix[3].xz, vec2( 0.417, 0.283 ) ) );']),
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
    shader.uniforms.uBarksMean = { value: mean };
    shader.uniforms.uBroadBark = {
      value: new Vector4(broad.across, broad.down, broad.blurred, broad.share),
    };
    shader.fragmentShader =
      passedOn +
      'uniform float uBarksMean;\nuniform vec4 uBroadBark; // how often across and down, how blurred, its share\n' +
      asLightAsCanBeShown(shownFrom) +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          [
            winds === undefined
              ? `vec4 texelColor = texture2D( map, vUv${softly} );`
              : `vec4 texelColor = texture2D( map, vUv + vec2( ${winds.wanders.by.toFixed(2)} * sin( vUv.y * ${winds.wanders.over.toFixed(2)} ), ${winds.climbs.toFixed(3)} * vUv.x )${softly} );`,
            // (read before anything is decided by them: docs/DEVICE_NOTES.md)
            'float itsGrain = dot( texelColor.rgb, vec3( 0.3333 ) ) / uBarksMean;',
            'float broadBark = dot( texture2D( map, vUv * uBroadBark.xy + 0.37, uBroadBark.z ).rgb, vec3( 0.3333 ) ) / uBarksMean;',
            ...(broad.deepened === undefined
              ? []
              : [
                  `broadBark = clamp( 1.0 + ${broad.deepened.toFixed(1)} * ( broadBark - 1.0 ), 0.5, 1.3 );`,
                ]),
            ...(broad.stain === undefined
              ? []
              : [
                  `texelColor.rgb *= mix( vec3( 1.0 ), vec3( ${broad.stain.join(', ')} ), smoothstep( 1.0, 0.55, broadBark + 0.6 * ( itsGrain - 1.0 ) ) );`,
                ]),
            'texelColor.rgb *= mix( 1.0, broadBark, uBroadBark.w );',
            ...(foot === undefined ? [] : [stainedAtItsFoot(foot)]),
            ...(scars === undefined ? [] : [scarred(scars)]),
            ...(hasNuts
              ? ['texelColor.rgb = mix( texelColor.rgb, vec3( uBarksMean ), vIsNut );']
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
        )
        .replace(
          ONCE_THE_LIGHTS_ARE_ADDED_UP,
          `{
 vec3 itsLightness = outgoingLight / max( diffuseColor.rgb, vec3( 0.004 ) ) * ( diffuse.r * uBarksMean );
 // (bent half by its strongest colour, which keeps the light's own colour, and half each colour by itself, which pales it as it brightens)
 vec4 bent = asLightAsCanBeShown( vec4( itsLightness, max( max( itsLightness.r, itsLightness.g ), itsLightness.b ) ) );
 outgoingLight *= 0.5 * ( bent.rgb + bent.a );
}
${ONCE_THE_LIGHTS_ARE_ADDED_UP}`,
        );
  });
}
