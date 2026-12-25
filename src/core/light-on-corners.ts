import { ShaderChunk, ShaderLib } from 'three';

// How much light falls on a thing is worked out at its corners, and goes in proportion between
// them. three.js 0.128 hands each corner's light on as colours: the lamp's on the side that faces
// the eye and on the other, and what comes from all round on each, twelve numbers. But the lamp has
// one colour wherever it falls, and so have the sky and the ground. So only how much of each there
// is goes from corner to dot, one number for each, and the colours are put to it at the dot. A phone
// writes out all that its corners hand on, for every corner of a frame, before it colours a dot.
//
// The island has one lamp and one light from all round (src/sky/lights.ts); a picture made at
// start-up may have a lamp and an even light (AmbientLight). A second of either, or a light of
// another kind, needs numbers of its own: a shader built for one does not compile, and says so. And
// it has none of what three.js calls a light probe, nine colours that every corner was lit by though
// all nine are black, and which were handed to the shader again at each change of material: a
// twentieth of the program's time.

const ONE_OF_EACH = `#if NUM_DIR_LIGHTS > 1 || NUM_HEMI_LIGHTS > 1 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0
#error a corner hands on the light of one lamp and one sky, and here are others (light-on-corners.ts)
#endif`;

const HANDED_ON = `varying float vLampOnFront;
varying float vSkyOnFront;
#ifdef DOUBLE_SIDED
	varying float vLampOnBack;
#endif`;

/** (`geometry` is what the leaves' own lighting asks after these lines: plants/leaf-light.ts) */
const AT_A_CORNER = `GeometricContext geometry;
geometry.position = mvPosition.xyz;
geometry.normal = normalize( transformedNormal );
geometry.viewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( -mvPosition.xyz );
vLampOnFront = 0.0;
vSkyOnFront = 0.0;
#ifdef DOUBLE_SIDED
	vLampOnBack = 0.0;
#endif
#if NUM_DIR_LIGHTS > 0
	float facesTheLamp = dot( geometry.normal, directionalLights[ 0 ].direction );
	vLampOnFront = saturate( facesTheLamp );
	#ifdef DOUBLE_SIDED
		vLampOnBack = saturate( - facesTheLamp );
	#endif
#endif
#if NUM_HEMI_LIGHTS > 0
	vSkyOnFront = 0.5 * dot( geometry.normal, hemisphereLights[ 0 ].direction ) + 0.5;
#endif`;

const AT_A_DOT = `vec3 lampsLight( vec3 share ) {
	#if NUM_DIR_LIGHTS > 0
		return PI * share * directionalLights[ 0 ].color;
	#else
		return vec3( 0.0 );
	#endif
}
vec3 lightFromAllRound( float skysShare ) {
	vec3 light = ambientLightColor;
	#if NUM_HEMI_LIGHTS > 0
		light += mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor, skysShare );
	#endif
	return PI * light;
}`;

/** How much of the lamp's light falls on the side of a two-sided thing that is seen: a share, for a material to change. */
export const LAMP_ON_THE_SIDE_SEEN = 'vec3( ( gl_FrontFacing ) ? vLampOnFront : vLampOnBack )';
/** And the light from all round that does. */
export const ALL_ROUND_ON_THE_SIDE_SEEN =
  'lightFromAllRound( ( gl_FrontFacing ) ? vSkyOnFront : 1.0 - vSkyOnFront )';

const IN_THE_VERTEX_SHADER = [
  [
    /varying vec3 vLightFront;\s*varying vec3 vIndirectFront;\s*#ifdef DOUBLE_SIDED\s*varying vec3 vLightBack;\s*varying vec3 vIndirectBack;\s*#endif/,
    `${ONE_OF_EACH}\n${HANDED_ON}`,
  ],
] as const;
const IN_THE_FRAGMENT_SHADER = [
  [IN_THE_VERTEX_SHADER[0][0], HANDED_ON],
  ['#include <lights_pars_begin>', `#include <lights_pars_begin>\n${AT_A_DOT}`],
  ['( gl_FrontFacing ) ? vIndirectFront : vIndirectBack', ALL_ROUND_ON_THE_SIDE_SEEN],
  ['+= vIndirectFront;', '+= lightFromAllRound( vSkyOnFront );'],
  ['( gl_FrontFacing ) ? vLightFront : vLightBack', `lampsLight( ${LAMP_ON_THE_SIDE_SEEN} )`],
  ['= vLightFront;', '= lampsLight( vec3( vLampOnFront ) );'],
] as const;

function changed(shader: string, changes: readonly (readonly [string | RegExp, string])[]): string {
  return changes.reduce((text, [from, to]) => {
    const found = typeof from === 'string' ? text.includes(from) : from.test(text);
    if (!found) throw new Error(`three.js's Lambert shader has no "${String(from)}" to change`);
    return text.replace(from, () => to);
  }, shader);
}

/** Has every Lambert material made afterwards hand its light on so. A three.js whose shader is not as expected stops here. */
export function handLightOnAsShares(): void {
  ShaderChunk.lights_lambert_vertex = AT_A_CORNER;
  const { lambert } = ShaderLib;
  lambert.vertexShader = changed(lambert.vertexShader, IN_THE_VERTEX_SHADER);
  lambert.fragmentShader = changed(lambert.fragmentShader, IN_THE_FRAGMENT_SHADER);
}
