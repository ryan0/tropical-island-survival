import type { MeshLambertMaterial } from 'three';
import { changeShader } from '../../core/changed-shaders';
import { ONCE_THE_LIGHTS_ARE_ADDED_UP, THE_LIGHTS_ADDED_UP, THE_SUNS_LIGHT } from './leaf-light';

// What a leaf's skin throws back of the light on it: the sky, and off a waxed leaf the sun.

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
  changeShader(material, (shader) => {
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
  });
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
  changeShader(material, (shader) => {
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
  });
  return material;
}
