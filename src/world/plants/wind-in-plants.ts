import type { IUniform, Material, MeshLambertMaterial } from 'three';
import { ITS_FOOT, ITS_SWING } from '../near-instances';
import {
  FURTHEST_FROM_ITS_JOINT,
  FURTHEST_FROM_ITS_TWIG,
  HANGS_ATTRIBUTE,
  SWINGS_ATTRIBUTE,
} from './boughs';

// How the wind moves what grows on the islet: one gust for all of it, seen to pass from plant to
// plant, and each thing giving as what it is made of does. Wood is stiff. A trunk bends as one curve
// from its foot, a palm's by a hand or two and a broad tree's by next to nothing; a bough turns as
// one piece about its joint, a long one slowly, with every twig and leaf it bears (boughs.ts); a
// sprig turns about the end of its twig; and its leaves quiver. The words are the vertex shaders'.
//
// The light on a thing is worked out where it stands in a calm: its shadows' picture is drawn
// twice a second, and a leaf that moved through a picture that stood still would flicker.

/** Which way the wind blows (towards -x), a little up, for what streams in it. */
export const THE_WINDS_WAY = [-0.95, 0.16, 0.26] as const;

/**
 * What a full wind does to each: small, for a bough by the eye is a limb as thick as an arm. A bough
 * is turned by up to this (radians), and a quick one swings so fast (radians a second); a sprig is
 * turned by up to this about its twig's end, and the tip of a leaf a metre long quivers by so much
 * (m); and the top of a tree ten metres high is moved by this (m), its middle by a quarter of it.
 */
const IN_A_FULL_WIND = {
  boughTurns: 0.034,
  boughSwings: 7,
  sprigTurns: 0.13,
  leafQuivers: 0.03,
  tenMetreTreeGives: 0.045,
} as const;

/**
 * How far from the eye the wind's coming and going is drawn: whole to the first distance, none
 * from the second (m). A shrub's leaves move by a dot at 40 m; a tall palm's crown at a full wind
 * still by ten at 60, on the sky, and by five at 120.
 */
type Reach = readonly [whole: number, none: number];
const SHRUBS_STIR_WITHIN: Reach = [40, 60];
export const PALMS_SWAY_WITHIN: Reach = [90, 130];

/** How much of the wind's coming and going is drawn at `seenAt`, a place as the eye has it. */
export const windDrawnAt = (seenAt: string, [whole, none]: Reach) =>
  `1.0 - smoothstep( ${whole.toFixed(1)}, ${none.toFixed(1)}, length( ${seenAt} ) )`;

export const WIND_WORDS = `
uniform float uTime, uWind;
const vec3 THE_WINDS_WAY = vec3( ${THE_WINDS_WAY.map((part) => part.toFixed(2)).join(', ')} );
// How hard it blows now at a place on the map: its gusts are some forty metres long and go with it.
float gustAt( vec2 place ) {
  return uWind * ( 1.0 + 0.34 * sin( dot( place, vec2( 0.13, 0.05 ) ) + uTime * 0.83 )
    + 0.22 * sin( dot( place, vec2( 0.21, - 0.17 ) ) + uTime * 1.71 ) );
}
// How a low, soft thing at a place is laid over, for each metre it gives before a full wind: down
// the wind, further in a gust, and a little about on a beat of its own.
vec3 laidOverAt( vec2 place, float itsOwn ) {
  return THE_WINDS_WAY * ( 0.8 * gustAt( place ) + 0.2 * uWind * sin( uTime * 2.7 + itsOwn ) )
    + vec3( 0.26, 0.0, 0.95 ) * ( 0.22 * uWind * sin( uTime * 1.9 + itsOwn * 1.7 ) );
}
`;

const STIRRED_WORDS = `
const vec3 ACROSS_THE_WIND = vec3( 0.26, 0.0, 0.95 );
// A broad tree gives as one curve from its foot, by the square of the height.
vec3 treeGives( vec3 foot, float up, float gust ) {
  float beat = dot( foot.xz, vec2( 1.7, 2.9 ) );
  return ( vec3( - 0.95, 0.0, 0.26 ) * ( 0.7 * gust + 0.3 * uWind * sin( uTime * 1.9 + beat ) )
    + ACROSS_THE_WIND * ( 0.35 * uWind * sin( uTime * 1.6 + beat * 1.7 ) ) ) * ( ${(IN_A_FULL_WIND.tenMetreTreeGives / 100).toFixed(6)} * up * up );
}
// What a corner of a bough is moved by for each metre from its joint. The bough runs along \`runs\`,
// which is as long as the bough is quick. It is turned and nothing else, so it is pushed square to
// the way it runs: pushed along it as well, wood was drawn out and shortened.
vec3 boughTurned( vec3 runs, vec3 foot, float gust ) {
  float quick = length( runs );
  vec3 way = runs / max( quick, 1e-3 );
  float itsOwn = dot( way, vec3( 5.1, 3.3, 7.7 ) ) + dot( foot.xz, vec2( 1.1, 0.7 ) );
  float beat = uTime * ( ${IN_A_FULL_WIND.boughSwings.toFixed(1)} * quick );
  vec3 pushed = THE_WINDS_WAY * ( 0.5 * gust + 0.3 * uWind * sin( beat * 0.73 + itsOwn * 1.7 ) )
    + ACROSS_THE_WIND * ( 0.35 * uWind * sin( beat * 0.87 + itsOwn * 3.1 ) );
  pushed.y += gust * ( 0.5 * sin( beat + itsOwn ) + 0.35 * sin( beat * 1.61 + itsOwn * 2.3 ) );
  return ( pushed - way * dot( pushed, way ) ) * ${IN_A_FULL_WIND.boughTurns.toFixed(4)};
}
// What a leaf's corner, which lies \`from\` its twig's end, is moved by: its sprig turns about that end,
// each on beats of its own, a large one by less; and each leaf of it quivers by itself.
vec3 leavesStir( vec3 twigsEnd, vec3 from, float gust ) {
  float out2 = dot( from, from ), out1 = sqrt( out2 );
  vec3 turns = sin( vec3( dot( twigsEnd, vec3( 6.1, 4.3, 5.7 ) ), dot( twigsEnd, vec3( 4.7, 7.9, 3.1 ) ), dot( twigsEnd, vec3( 3.7, 5.3, 8.3 ) ) )
    + uTime * vec3( 7.3, 5.9, 8.7 ) );
  return cross( turns, from ) * ( ${IN_A_FULL_WIND.sprigTurns.toFixed(3)} * gust / ( 1.0 + 2.5 * out1 ) )
    + vec3( 0.3, 1.0, 0.4 ) * ( sin( uTime * 11.0 + turns.x + dot( from, vec3( 7.0, 3.0, 9.0 ) ) / max( out1, 1e-3 ) ) * ${IN_A_FULL_WIND.leafQuivers.toFixed(3)} * gust * out2 );
}
`;

/**
 * What of a plant a material draws, for how the wind moves it: a tree's or a shrub's wood; the
 * leaves on its twigs, in one shape with the thin wood that bears them; leaves that are each
 * placed by themselves (near-instances.ts), which move as the sprigs they stand for do; or a low
 * plant, soft all through, that is laid over by a gust as grass is.
 */
export type Stirs = 'wood' | 'leaves on their twigs' | 'leaves by themselves' | 'a low plant';

/** A low plant gives before a full wind by this for the square of its height over its foot (m for each m squared). */
const LOW_PLANTS_GIVE = 0.14;

/** What a shader asks of its mesh to move it, where it finds the foot of the plant, and how it works out `stirred`. */
interface HowItMoves {
  asks: string;
  itsFoot: string;
  stirs: string;
}

const PLANTS_OWN_PLACE = '( modelMatrix * instanceMatrix[3] ).xyz';
const AS_ITS_TREE_AND_ITS_BOUGH =
  'treeGives( itsFoot, overItsFoot, gust ) + boughTurned( runs, itsFoot, gust ) * lever';
// (a bough's way as this plant has it, as long as it is quick, and a corner's lever in metres)
const ITS_BOUGH = `vec3 runs = stands * ${SWINGS_ATTRIBUTE}.xyz;
  float size = length( runs ) / max( length( ${SWINGS_ATTRIBUTE}.xyz ), 1e-3 );
  runs /= max( size, 1e-3 );
  float lever = ${SWINGS_ATTRIBUTE}.w * ${FURTHEST_FROM_ITS_JOINT.toFixed(1)} * size;`;

const HOW_IT_MOVES: Record<Stirs, HowItMoves> = {
  wood: {
    asks: `attribute vec4 ${SWINGS_ATTRIBUTE};`,
    itsFoot: PLANTS_OWN_PLACE,
    stirs: `${ITS_BOUGH}
  stirred = ${AS_ITS_TREE_AND_ITS_BOUGH};`,
  },
  'leaves on their twigs': {
    asks: `attribute vec4 ${SWINGS_ATTRIBUTE}, ${HANGS_ATTRIBUTE};`,
    itsFoot: PLANTS_OWN_PLACE,
    stirs: `${ITS_BOUGH}
  vec3 from = stands * ( ${HANGS_ATTRIBUTE}.xyz * ${FURTHEST_FROM_ITS_TWIG.toFixed(1)} );
  stirred = ${AS_ITS_TREE_AND_ITS_BOUGH} + leavesStir( at - from, from, gust );`,
  },
  'leaves by themselves': {
    asks: `attribute vec4 ${ITS_SWING};
attribute vec3 ${ITS_FOOT};`,
    itsFoot: ITS_FOOT,
    stirs: `vec3 runs = ${ITS_SWING}.xyz, twigsEnd = ${PLANTS_OWN_PLACE};
  float lever = ${ITS_SWING}.w;
  stirred = ${AS_ITS_TREE_AND_ITS_BOUGH} + leavesStir( twigsEnd, at - twigsEnd, gust );`,
  },
  // (each leaf of it quivers on a beat of its own, by the way it grows from the foot)
  'a low plant': {
    asks: '',
    itsFoot: PLANTS_OWN_PLACE,
    stirs: `vec2 out2 = at.xz - itsFoot.xz;
  float reach2 = dot( out2, out2 );
  stirred = laidOverAt( itsFoot.xz, dot( itsFoot.xz, vec2( 2.3, 1.7 ) ) ) * ( ${LOW_PLANTS_GIVE} * overItsFoot * overItsFoot );
  stirred.y += sin( uTime * 5.3 + dot( out2, vec2( 5.0, 8.0 ) ) * inversesqrt( max( reach2, 1e-4 ) ) + itsFoot.x * 3.0 ) * ( ${IN_A_FULL_WIND.leafQuivers.toFixed(3)} * gust * reach2 );`,
  },
};

/** Has a shrub's or a tree's material stir in the wind. (Every one stood as if carved, whatever blew: only the palms' fronds and the grass moved, 24 December 2026.) */
export function stirredByTheWind<Stirred extends MeshLambertMaterial>(
  material: Stirred,
  uniforms: Record<string, IUniform>,
  stirs: Stirs,
): Stirred {
  const { asks, itsFoot, stirs: stirring } = HOW_IT_MOVES[stirs];
  const patchBefore = material.onBeforeCompile.bind(material);
  const nameBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${nameBefore()}, stirred: ${stirs}`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    shader.vertexShader =
      `${asks}\n${STIRRED_WORDS}` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
#ifdef USE_INSTANCING
 vec3 itsFoot = ${itsFoot};
 float windDrawn = ${windDrawnAt('( viewMatrix * vec4( itsFoot, 1.0 ) ).xyz', SHRUBS_STIR_WITHIN)};
 if ( windDrawn > 0.0 ) {
  mat3 stands = mat3( modelMatrix ) * mat3( instanceMatrix );
  vec3 at = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
  float overItsFoot = max( at.y - itsFoot.y, 0.0 );
  float gust = gustAt( itsFoot.xz );
  vec3 stirred;
  ${stirring}
  mvPosition.xyz += mat3( viewMatrix ) * ( stirred * windDrawn );
  gl_Position = projectionMatrix * mvPosition;
 }
#endif`,
      );
    blownBy(shader, uniforms);
  };
  standingStillWithout(material, [SWINGS_ATTRIBUTE, HANGS_ATTRIBUTE]);
  return material;
}

/** What three.js gives the shader for an attribute its mesh has none of: nothing, so that a shape with no boughs has none turned. */
function standingStillWithout(material: Material, attributes: readonly string[]): void {
  const withDefaults = material as Material & { defaultAttributeValues?: Record<string, number[]> };
  withDefaults.defaultAttributeValues = {
    ...withDefaults.defaultAttributeValues,
    ...Object.fromEntries(attributes.map((name) => [name, [0, 0, 0, 0]])),
  };
}

/** Hands a shader the uniforms `WIND_WORDS` asks for. */
export function blownBy(
  shader: { uniforms: Record<string, IUniform>; vertexShader: string },
  uniforms: Record<string, IUniform>,
): void {
  shader.uniforms.uTime = uniforms.uTime;
  shader.uniforms.uWind = uniforms.uWind;
  shader.vertexShader = WIND_WORDS + shader.vertexShader;
}
