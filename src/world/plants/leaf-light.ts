import type { MeshLambertMaterial } from 'three';
import type { Rgb } from '../../core/maths';
import { SHADOW_ON_A_LEAF } from '../../core/shadow-reading';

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
 *
 * `name` must differ for every material this is called on. three.js shares one compiled shader
 * between materials whose patches read the same, and fronds lying on the ground would then
 * sway with the palms' wind.
 */
export function lightLeavesFromBothSides(
  material: MeshLambertMaterial,
  name: string,
  through: Rgb | null = null,
  undersideGives = 1,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => name;
  material.defines = { ...material.defines, [SHADOW_ON_A_LEAF]: '' };
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    if (through === null) {
      shader.fragmentShader = shader.fragmentShader.replace(
        /\( gl_FrontFacing \) \? (\w+) : \w+/g,
        undersideGives === 1
          ? '$1'
          : `( ( gl_FrontFacing ) ? $1 : $1 * ${undersideGives.toFixed(2)} )`,
      );
      return;
    }
    const tint = `vec3(${through.join(',')})`;
    shader.fragmentShader = shader.fragmentShader.replace(
      '( gl_FrontFacing ) ? vLightFront : vLightBack',
      `( gl_FrontFacing ) ? vLightFront + vLightBack * ${tint} : vLightBack + vLightFront * ${tint}`,
    );
  };
  return material;
}

/** The line of three.js 0.128's Lambert fragment shader that works out the sun's light, and the one that adds the lights up. */
const THE_SUNS_LIGHT =
  'reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert( diffuseColor.rgb ) * getShadowMask();';
const THE_LIGHTS_ADDED_UP =
  'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
/** The line after that one, which stays as it is where a patch has changed how they are added. */
const ONCE_THE_LIGHTS_ARE_ADDED_UP = '#include <envmap_fragment>';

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
  name: string,
  { through, undersideGives, fromTheSand }: LightInTheOpen,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => name;
  material.defines = { ...material.defines, [SHADOW_ON_A_LEAF]: '' };
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    const tint = `vec3(${through.join(',')})`;
    const side = `( ( gl_FrontFacing ) ? 1.0 : ${undersideGives.toFixed(2)} )`;
    if (!shader.fragmentShader.includes(THE_LIGHTS_ADDED_UP))
      throw new Error(`${name}: the line that adds the lights up is not where it was`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '( gl_FrontFacing ) ? vLightFront : vLightBack',
        `( vLightFront + vLightBack * ${tint} ) * ${side}`,
      )
      .replace('( gl_FrontFacing ) ? vIndirectFront : vIndirectBack', `vIndirectFront * ${side}`)
      .replace(
        THE_LIGHTS_ADDED_UP,
        `vec3 outgoingLight = max( reflectedLight.directDiffuse, BRDF_Diffuse_Lambert( diffuseColor.rgb ) * directionalLights[ 0 ].color * ( PI * ${fromTheSand.toFixed(2)} ) ) + reflectedLight.indirectDiffuse + totalEmissiveRadiance;`,
      );
  };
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
  const patchBefore = material.onBeforeCompile.bind(material);
  const keyBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${keyBefore()}, never darker than ${share}`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    if (!shader.fragmentShader.includes(THE_SUNS_LIGHT)) {
      throw new Error("three.js's Lambert shader no longer works out the sun's light as expected");
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      THE_SUNS_LIGHT,
      [
        THE_SUNS_LIGHT,
        '#if NUM_DIR_LIGHTS > 0',
        // (a leaf is told from the bush's wood, which wears the same picture, by how green it is)
        ` float isLeaf = mix( ${WOOD_HAS.toFixed(2)}, 1.0, smoothstep( 0.05, 0.3, 1.0 - diffuseColor.r / max( diffuseColor.g, 0.001 ) ) );`,
        '#if defined( USE_COLOR ) && defined( USE_FOG )',
        ` float forADarkCorner = clamp( inversesqrt( max( max( vColor.r, vColor.g ), 0.01 ) ), 1.0, ${MORE_FOR_A_DARK_CORNER_AT_MOST.toFixed(1)} );`,
        ` isLeaf *= mix( forADarkCorner, 1.0, smoothstep( ${MORE_NEAR_THE_EYE.map((metres) => metres.toFixed(1)).join(', ')}, fogDepth ) );`,
        '#endif',
        ` reflectedLight.directDiffuse = max( reflectedLight.directDiffuse, BRDF_Diffuse_Lambert( diffuseColor.rgb ) * directionalLights[ 0 ].color * isLeaf * vec3( ${THROUGH_LEAVES.map((part) => (Math.PI * share * part).toFixed(3)).join(', ')} ) );`,
        '#endif',
      ].join('\n'),
    );
  };
  return material;
}

/** The brightness of a plant's corner colours in its heart, and among its outermost leaves. */
const IN_ITS_HEART = 0.35;
const ON_ITS_OUTSIDE = 0.85;

/** How a leaf's skin mirrors the sky (`skyOnItsLeaves`), as shares of the sky's light. */
export interface SkyOnALeaf {
  /** Off a leaf that is looked at squarely. */
  squarely: number;
  /** And so much more off one seen edge on, where any smooth skin is a mirror. */
  atAGlance: number;
}

/**
 * Has a material's leaves show the sky on their skins: any leaf throws back a little of the sky it
 * faces as it is, blue and all, which in the shade is as much red and blue as the leaf's own green
 * has. It is worked out by the corner, and so costs little on every tree. (Without it the shade
 * under the trees was a pure green, and a hedge's lightest leaves were 134 179 93 where a
 * photograph's are 128 153 105.) The nearest of a waxed kind have a finer one
 * (`shiningAsWaxDoes`), over this one.
 */
export function skyOnItsLeaves(
  material: MeshLambertMaterial,
  { squarely, atAGlance }: SkyOnALeaf,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  const keyBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${keyBefore()}, sky ${squarely} ${atAGlance}`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    if (!shader.fragmentShader.includes(ONCE_THE_LIGHTS_ARE_ADDED_UP)) {
      throw new Error("three.js's Lambert shader no longer adds up its lights as expected");
    }
    shader.vertexShader =
      'varying float vSkyOnLeaf;\n' +
      shader.vertexShader.replace(
        '#include <lights_lambert_vertex>',
        [
          '#include <lights_lambert_vertex>',
          'vSkyOnLeaf = 0.0;',
          '#if NUM_HEMI_LIGHTS > 0',
          ' float leafFaces = dot( geometry.normal, geometry.viewDir );',
          ' vec3 seenSide = leafFaces < 0.0 ? - geometry.normal : geometry.normal;',
          ' float leafAtAGlance = 1.0 - abs( leafFaces );',
          ' leafAtAGlance *= leafAtAGlance;',
          // (how far up the eye's line goes when the leaf has thrown it back: none of the sky is below the land's edge)
          ' float throwsUp = dot( reflect( - geometry.viewDir, seenSide ), hemisphereLights[ 0 ].direction );',
          ` vSkyOnLeaf = smoothstep( - 0.35, 0.6, throwsUp ) * ( ${squarely.toFixed(3)} + ${atAGlance.toFixed(3)} * leafAtAGlance * leafAtAGlance );`,
          // (a plant's insides are darkened by its corners' colours, and no sky reaches in there)
          ' #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )',
          `  vSkyOnLeaf *= smoothstep( ${IN_ITS_HEART.toFixed(2)}, ${ON_ITS_OUTSIDE.toFixed(2)}, max( vColor.r, vColor.g ) );`,
          ' #endif',
          '#endif',
        ].join('\n'),
      );
    shader.fragmentShader =
      'varying float vSkyOnLeaf;\n' +
      shader.fragmentShader.replace(
        ONCE_THE_LIGHTS_ARE_ADDED_UP,
        [
          '#if NUM_HEMI_LIGHTS > 0',
          ' outgoingLight += hemisphereLights[ 0 ].skyColor * vSkyOnLeaf;',
          '#endif',
          ONCE_THE_LIGHTS_ARE_ADDED_UP,
        ].join('\n'),
      );
  };
  return material;
}

/** Of the light on a petal's far side, so much shows through it. */
const THROUGH_A_PETAL = 0.7;

/**
 * Has what a rosette bears beside its leaves, its flowers and its fruit, take the light as it is:
 * it comes through a white petal white, and a petal has none of its plant's own cast of green.
 * (Lit as the leaves are, a flower that faced away from the sun was a brown hand on the leaf
 * behind it.) `isAPetal` asks it of a corner, in the vertex shader's words. `through` is what the
 * material's leaves let by (`lightLeavesFromBothSides`), which its fragment shader adds for every
 * dot and is taken off a petal's here.
 */
export function petalsKeepTheirOwnColour(
  material: MeshLambertMaterial,
  through: Rgb,
  isAPetal: string,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  const keyBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${keyBefore()}, with petals`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <color_vertex>',
        [
          '#include <color_vertex>',
          '#ifdef USE_INSTANCING_COLOR',
          ` if ( ${isAPetal} ) vColor.xyz = color.xyz;`,
          '#endif',
        ].join('\n'),
      )
      .replace(
        '#include <lights_lambert_vertex>',
        [
          '#include <lights_lambert_vertex>',
          `if ( ${isAPetal} ) {`,
          ` vec3 onItsFace = vLightFront + vLightBack * ${THROUGH_A_PETAL.toFixed(2)};`,
          ` vec3 onItsBack = vLightBack + vLightFront * ${THROUGH_A_PETAL.toFixed(2)};`,
          ` vec3 throughALeaf = vec3( ${through.join(', ')} );`,
          ' vLightFront = ( onItsFace - throughALeaf * onItsBack ) / ( 1.0 - throughALeaf * throughALeaf );',
          ' vLightBack = ( onItsBack - throughALeaf * onItsFace ) / ( 1.0 - throughALeaf * throughALeaf );',
          '}',
        ].join('\n'),
      );
  };
  return material;
}

/** How a waxed leaf shines (`shiningAsWaxDoes`). */
export interface Gloss {
  /** How much of the sun's light its upper side shines back where it faces half way between sun and eye. */
  sun: number;
  /** How tight that shine is: the power its falling away is raised to. */
  tightness: number;
  /** How far the shine is whitened from the sun's own colour, 0 to 1. */
  whitened: number;
  /** The lamp's strengths between which the glare comes in: a lamp dimmed by cloud throws none. */
  lampFor: readonly [none: number, all: number];
  /** How much of the sky's light it gives back where it is seen at a glance. */
  sky: number;
  /** The share of both that its underside gives, which is matt. */
  underside: number;
  /**
   * How high its veins and its skin's unevenness stand (m), for all the lightness its picture has
   * from black to white: the shine breaks on them. (On a smooth face it was one round spot.)
   */
  relief: number;
}

/**
 * Has a material's leaves shine as a waxed, fleshy leaf does: a white glare where the leaf faces
 * half way between the sun and the eye, none in a shadow, and a pale wash of the sky where it is
 * seen at a glance. It is light the leaf's skin throws back, and so it is added to the leaf's
 * colour and not multiplied by it: worked into the light that falls on the leaf, it came out a
 * brighter green and no shine at all. For a material drawn for a few things near the eye: it is
 * worked out dot by dot.
 */
export function shiningAsWaxDoes(material: MeshLambertMaterial, gloss: Gloss): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    const { fragmentShader } = shader;
    if (!fragmentShader.includes(THE_SUNS_LIGHT) || !fragmentShader.includes(THE_LIGHTS_ADDED_UP)) {
      throw new Error("three.js's Lambert shader no longer adds up its lights as expected");
    }
    shader.vertexShader =
      'varying vec3 vSheenNormal;\nvarying vec3 vSheenToEye;\n' +
      shader.vertexShader.replace(
        '#include <lights_lambert_vertex>',
        [
          '#include <lights_lambert_vertex>',
          ' vSheenNormal = transformedNormal;',
          ' vSheenToEye = -mvPosition.xyz;',
        ].join('\n'),
      );
    shader.fragmentShader =
      'varying vec3 vSheenNormal;\nvarying vec3 vSheenToEye;\n' +
      fragmentShader
        .replace(
          THE_SUNS_LIGHT,
          [
            'float leafInTheSun = getShadowMask();',
            'reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert( diffuseColor.rgb ) * leafInTheSun;',
          ].join('\n'),
        )
        .replace(
          THE_LIGHTS_ADDED_UP,
          [
            THE_LIGHTS_ADDED_UP,
            'vec3 sheenNormal = normalize( vSheenNormal ) * ( gl_FrontFacing ? 1.0 : -1.0 );',
            'vec3 sheenToEye = normalize( vSheenToEye );',
            // (the leaf's skin tilted by the slope of its picture's lightness, from dot to dot)
            ' float skin = dot( texelColor.rgb, vec3( 0.3333 ) );',
            ' vec3 dotAcross = dFdx( - vSheenToEye ), dotUp = dFdy( - vSheenToEye );',
            ' vec3 skinRight = cross( dotUp, sheenNormal ), skinUp = cross( sheenNormal, dotAcross );',
            ' float dotsFace = dot( dotAcross, skinRight );',
            ` vec3 skinClimbs = ( dFdx( skin ) * skinRight + dFdy( skin ) * skinUp ) * sign( dotsFace ) * ${gloss.relief.toFixed(4)};`,
            ' sheenNormal = normalize( max( abs( dotsFace ), 1e-9 ) * sheenNormal - skinClimbs );',
            `float sheenSide = gl_FrontFacing ? 1.0 : ${gloss.underside.toFixed(2)};`,
            '#if NUM_DIR_LIGHTS > 0',
            ' vec3 halfWayToSun = normalize( directionalLights[ 0 ].direction + sheenToEye );',
            ` float sunShine = pow( max( dot( sheenNormal, halfWayToSun ), 0.0001 ), ${gloss.tightness.toFixed(1)} );`,
            ' vec3 glare = directionalLights[ 0 ].color;',
            ' float lampStrength = dot( glare, vec3( 0.3333 ) );',
            ` glare = mix( glare, vec3( lampStrength ), ${gloss.whitened.toFixed(2)} ) * smoothstep( ${gloss.lampFor[0].toFixed(2)}, ${gloss.lampFor[1].toFixed(2)}, lampStrength );`,
            ` outgoingLight += glare * ( sunShine * leafInTheSun * sheenSide * ${gloss.sun.toFixed(2)} );`,
            '#endif',
            '#if NUM_HEMI_LIGHTS > 0',
            // (the sky shows in a leaf only where the leaf would throw the eye's line up into it,
            // and strongly only at a glance, as in any smooth skin)
            ' float glance = 1.0 - max( dot( sheenNormal, sheenToEye ), 0.0 );',
            ' float skyShows = max( dot( reflect( -sheenToEye, sheenNormal ), hemisphereLights[ 0 ].direction ), 0.0 );',
            ` outgoingLight += hemisphereLights[ 0 ].skyColor * ( glance * glance * glance * glance * skyShows * sheenSide * ${gloss.sky.toFixed(2)} );`,
            '#endif',
          ].join('\n'),
        );
  };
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
  const patchBefore = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    if (!shader.fragmentShader.includes(THE_SUNS_LIGHT)) {
      throw new Error("three.js's Lambert shader no longer works out the sun's light as expected");
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      THE_SUNS_LIGHT,
      `reflectedLight.directDiffuse *= BRDF_Diffuse_Lambert( diffuseColor.rgb ) * mix( getShadowMask(), 1.0, ${share.toFixed(2)} );`,
    );
    if (wraps === 0) return;
    const wrapped = (dot: string) =>
      `( saturate( ${dot} * ${(1 - wraps).toFixed(2)} + ${wraps.toFixed(2)} ) - saturate( ${dot} ) )`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <lights_lambert_vertex>',
      [
        '#include <lights_lambert_vertex>',
        '#if NUM_DIR_LIGHTS > 0',
        ' float sunOnLeaf = dot( geometry.normal, directionalLights[ 0 ].direction );',
        ` vLightFront += ${wrapped('sunOnLeaf')} * PI * directionalLights[ 0 ].color;`,
        ' #ifdef DOUBLE_SIDED',
        `  vLightBack += ${wrapped('- sunOnLeaf')} * PI * directionalLights[ 0 ].color;`,
        ' #endif',
        '#endif',
      ].join('\n'),
    );
  };
  return material;
}
