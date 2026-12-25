import { Vector3, type MeshLambertMaterial, type Shader } from 'three';
import { changeShader } from '../../core/changed-shaders';
import { ALL_ROUND_ON_THE_SIDE_SEEN, LAMP_ON_THE_SIDE_SEEN } from '../../core/light-on-corners';
import type { Rgb } from '../../core/maths';
import { SHADOW_ON_A_LEAF } from '../../core/shadow-reading';

/** The uniform of how much of the light on a leaf's far side shows through it, by colour. */
const THROUGH_A_LEAF = 'uThroughALeaf';

/** Has a shader know that. */
function letsLightThrough(shader: Shader, through: Rgb): void {
  shader.uniforms[THROUGH_A_LEAF] = { value: new Vector3(...through) };
  shader.fragmentShader = `uniform vec3 ${THROUGH_A_LEAF};\n${shader.fragmentShader}`;
}

/** How much of the lamp's light a side has that is seen, with what `through` lets by of the light on the other. */
const withLightThrough = (through: string) =>
  `( ( gl_FrontFacing ) ? vLampOnFront + vLampOnBack * ${through} : vLampOnBack + vLampOnFront * ${through} )`;

/**
 * How leaves take the light. three.js lights the back of a two-sided surface as if it faced the
 * other way, which turns the far side of every leaf card black. A leaf is thin: light that
 * falls on one side shows on the other.
 *
 * With no `through`, the leaf is lit the same from both sides, as if its back did not exist;
 * or its underside gives back `undersideGives` of that, where an underside seen is one in the
 * plant's own shade (a bush's leaves, cupped to the sky and looked at from beside it). With a
 * `through`, that share of the light on the far side is added, tinted: the yellow-green glow of
 * a frond seen from underneath with the sun above it.
 */
export function lightLeavesFromBothSides(
  material: MeshLambertMaterial,
  through: Rgb | null = null,
  undersideGives = 1,
): MeshLambertMaterial {
  material.defines = { ...material.defines, [SHADOW_ON_A_LEAF]: '' };
  changeShader(material, (shader) => {
    if (through === null) {
      const side =
        undersideGives === 1
          ? ''
          : ` * ( ( gl_FrontFacing ) ? 1.0 : ${undersideGives.toFixed(2)} )`;
      shader.fragmentShader = shader.fragmentShader
        .replace(LAMP_ON_THE_SIDE_SEEN, `vec3( vLampOnFront${side} )`)
        .replace(ALL_ROUND_ON_THE_SIDE_SEEN, `lightFromAllRound( vSkyOnFront )${side}`);
      return;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      LAMP_ON_THE_SIDE_SEEN,
      withLightThrough(THROUGH_A_LEAF),
    );
    letsLightThrough(shader, through);
  });
  return material;
}

/** The line of three.js 0.128's Lambert fragment shader that works out the sun's light, and the one that adds the lights up. */
export const THE_SUNS_LIGHT =
  'reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert( diffuseColor.rgb ) * getShadowMask();';
export const THE_LIGHTS_ADDED_UP =
  'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
/** The line after that one, which stays as it is where a patch has changed how they are added. */
export const ONCE_THE_LIGHTS_ARE_ADDED_UP = '#include <envmap_fragment>';

/**
 * For the leaves of a small plant that stands in the open over pale sand, each lit as the part
 * of a mound it stands on: its shade is filled with light. Where the lamp's light on a leaf is
 * little (it faces away from a sun that is never overhead, or stands in a shadow), the leaf
 * has at least the share `fromTheSand` of the lamp's full light, which is the sand's light
 * thrown back up at it (so that under cloud, or the moon, it is as much less as the sand's
 * is); the light that falls on it from behind shows through it, tinted by `through`, whichever
 * side is seen; and an underside gives back `undersideGives` of the whole. A leaf in the sun
 * is as it was.
 */
export function lightLeavesInTheOpen(
  material: MeshLambertMaterial,
  { through, undersideGives, fromTheSand }: LightInTheOpen,
): MeshLambertMaterial {
  material.defines = { ...material.defines, [SHADOW_ON_A_LEAF]: '' };
  changeShader(material, (shader) => {
    const side = `( ( gl_FrontFacing ) ? 1.0 : ${undersideGives.toFixed(2)} )`;
    if (!shader.fragmentShader.includes(THE_LIGHTS_ADDED_UP))
      throw new Error('the line that adds the lights up is not where it was');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        LAMP_ON_THE_SIDE_SEEN,
        `( vLampOnFront + vLampOnBack * ${THROUGH_A_LEAF} ) * ${side}`,
      )
      .replace(ALL_ROUND_ON_THE_SIDE_SEEN, `lightFromAllRound( vSkyOnFront ) * ${side}`)
      .replace(
        THE_LIGHTS_ADDED_UP,
        `vec3 outgoingLight = max( reflectedLight.directDiffuse, BRDF_Diffuse_Lambert( diffuseColor.rgb ) * directionalLights[ 0 ].color * ( PI * ${fromTheSand.toFixed(2)} ) ) + reflectedLight.indirectDiffuse + totalEmissiveRadiance;`,
      );
    letsLightThrough(shader, through);
  });
  return material;
}

/** How a small plant's leaves are lit in the open (`lightLeavesInTheOpen`). */
export interface LightInTheOpen {
  /** How much of the light on a leaf's far side shows through it, by colour. */
  through: Rgb;
  /** The share of all of it that an underside gives back. */
  undersideGives: number;
  /** A leaf has at least this share of the lamp's full light. */
  fromTheSand: number;
}

/** The colour of the light under leaves: some has come through them, and is greener for it. */
const THROUGH_LEAVES: Rgb = [0.88, 1, 0.72];
/** And the share of it that wood has, through which none comes. */
const WOOD_HAS = 0.35;
/**
 * A leaf deep in its plant is dark twice over: its corners' colours darken it, and it gets no more
 * than the least light. (Found by drawing each term by itself, 24 December 2026: the leaves that
 * were black had corners at a quarter, and no share of the lamp's light mended them that did not
 * flatten the leaves in the open too: at 0.46 for 0.34 the bush went flat and they stayed black.)
 * So the least light is more on a leaf by the square root of its corners' darkness, and by no more
 * than this.
 */
const MORE_FOR_A_DARK_CORNER_AT_MOST = 2.2;
/** But only where a leaf is seen as one: from the first of these distances (m) to the second it goes, for from there on a bush's dark is the hollows between its leaves, which are what gives it depth. */
const MORE_NEAR_THE_EYE: readonly [all: number, none: number] = [7, 18];

/**
 * Has no leaf of a material darker than one lit by `share` of the lamp's full light, wherever it
 * faces and whatever stands over it: the light that comes through the leaves above and up off the
 * pale ground, which in a real thicket's shade leaves every leaf a green that can be seen. A leaf
 * in the sun is as it was. (By the sky's light alone, a bush under a tree was a black hole with a
 * few green rosettes in it: 18 of 255 in its middle tones, where photographs have 67 to 104.)
 */
export function neverBlackInShade(
  material: MeshLambertMaterial,
  share: number,
): MeshLambertMaterial {
  changeShader(material, (shader) => {
    if (!shader.fragmentShader.includes(THE_SUNS_LIGHT)) {
      throw new Error("three.js's Lambert shader no longer works out the sun's light as expected");
    }
    const least = new Vector3(...THROUGH_LEAVES).multiplyScalar(Math.PI * share);
    shader.uniforms.uLeastOfTheLamp = { value: least };
    shader.fragmentShader = `uniform vec3 uLeastOfTheLamp;\n${shader.fragmentShader.replace(
      THE_SUNS_LIGHT,
      [
        THE_SUNS_LIGHT,
        '#if NUM_DIR_LIGHTS > 0',
        // (a leaf is told from the bush's wood, which wears the same picture, by how green it is)
        ` float isLeaf = mix( ${WOOD_HAS.toFixed(2)}, 1.0, smoothstep( 0.05, 0.3, 1.0 - diffuseColor.r / max( diffuseColor.g, 0.001 ) ) );`,
        '#if defined( USE_COLOR ) && defined( USE_FOG )',
        ` float forADarkCorner = clamp( inversesqrt( max( max( vColor.r, vColor.g ), 0.01 ) ), 1.0, ${MORE_FOR_A_DARK_CORNER_AT_MOST.toFixed(1)} );`,
        ` isLeaf *= mix( forADarkCorner, 1.0, smoothstep( ${MORE_NEAR_THE_EYE.map((metres) => metres.toFixed(1)).join(', ')}, METRES_BEFORE_THE_EYE ) );`,
        '#endif',
        ` reflectedLight.directDiffuse = max( reflectedLight.directDiffuse, BRDF_Diffuse_Lambert( diffuseColor.rgb ) * directionalLights[ 0 ].color * isLeaf * uLeastOfTheLamp );`,
        '#endif',
      ].join('\n'),
    )}`;
  });
  return material;
}

/** Of the light on a petal's far side, so much shows through it. */
const THROUGH_A_PETAL = 0.7;

/**
 * Has what a rosette bears beside its leaves, its flowers and its fruit, take the light as it is:
 * it comes through a white petal white, and a petal has none of its plant's own cast of green.
 * (Lit as the leaves are, a flower that faced away from the sun was a brown hand on the leaf
 * behind it.) `isAPetal` asks it of a place in the leaf's picture, by what a shader calls it.
 * It is for a material whose leaves let light through (`lightLeavesFromBothSides`).
 */
export function petalsKeepTheirOwnColour(
  material: MeshLambertMaterial,
  isAPetal: (at: string) => string,
): MeshLambertMaterial {
  changeShader(material, (shader) => {
    const throughALeaf = withLightThrough(THROUGH_A_LEAF);
    if (!shader.fragmentShader.includes(throughALeaf)) {
      throw new Error('petals are asked of a material whose leaves let no light through');
    }
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      [
        '#include <color_vertex>',
        '#ifdef USE_INSTANCING_COLOR',
        ` if ( ${isAPetal('uv')} ) vColor.xyz = color.xyz;`,
        '#endif',
      ].join('\n'),
    );
    const throughEither = `( ( ${isAPetal('vUv')} ) ? vec3( ${THROUGH_A_PETAL.toFixed(2)} ) : ${THROUGH_A_LEAF} )`;
    shader.fragmentShader = shader.fragmentShader.replace(
      throughALeaf,
      withLightThrough(throughEither),
    );
  });
  return material;
}

/**
 * Has a material's leaves stand in a shade that is not dark: the leaves above let light through,
 * and so a roof of leaves seen from underneath glows, where an opaque one would be near black
 * under its own shadow. `share` of the sun's light reaches a leaf that is in shadow.
 *
 * And the sun's light is scattered among a crown's leaves: `wraps` is how far it comes round a
 * leaf that is turned from it, as a share of the whole (none at 0). Lit by where it faces alone,
 * a hanging leaf with the sun overhead had none on either side, and a crown was "near-black
 * rosettes beside lime ones".
 */
export function inShadeOfLeaves(
  material: MeshLambertMaterial,
  share: number,
  wraps = 0,
): MeshLambertMaterial {
  changeShader(material, (shader) => {
    if (!shader.fragmentShader.includes(THE_SUNS_LIGHT)) {
      throw new Error("three.js's Lambert shader no longer works out the sun's light as expected");
    }
    shader.uniforms.uSunInTheShade = { value: share };
    shader.fragmentShader = `uniform float uSunInTheShade;\n${shader.fragmentShader.replace(
      THE_SUNS_LIGHT,
      'reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert( diffuseColor.rgb ) * mix( getShadowMask(), 1.0, uSunInTheShade );',
    )}`;
    if (wraps === 0) return;
    const wrapped = (dot: string) =>
      `( saturate( ${dot} * ${(1 - wraps).toFixed(2)} + ${wraps.toFixed(2)} ) - saturate( ${dot} ) )`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <lights_lambert_vertex>',
      [
        '#include <lights_lambert_vertex>',
        '#if NUM_DIR_LIGHTS > 0',
        ` vLampOnFront += ${wrapped('facesTheLamp')};`,
        ' #ifdef DOUBLE_SIDED',
        `  vLampOnBack += ${wrapped('- facesTheLamp')};`,
        ' #endif',
        '#endif',
      ].join('\n'),
    );
  });
  return material;
}
