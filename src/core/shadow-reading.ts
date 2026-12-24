import { ShaderChunk } from 'three';

// How every lit shader reads the sun's shadows: three.js 0.128's own lines, changed in four
// ways. Three are for the graphics driver of Ryan's phone, a Pixel 10, on which three.js's own
// took no shadow at all and, once they did, lost the graphics context
// (docs/DEVICE_NOTES.md, "Shadows on the Pixel 10", 27 to 30 November 2026). All four hold for
// one lamp that casts, which is what the island has (src/sky/lights.ts).

/** The pieces of three.js's shaders that are changed. */
export const SHADOW_READING_CHUNKS = [
  'shadowmap_pars_fragment',
  'shadowmask_pars_fragment',
  'lights_fragment_begin',
] as const;

// 1. Smoother edges. three.js softens a shadow's edge by reading the shadows' picture 17 times
// for every dot it lights. These lines read it 9 times, weighted by where the dot falls between
// the picture's own dots, which gives an edge just as soft and smoother (no steps). And a leaf
// reads it 4 times, for an edge two dots wide and not three: on sand or a trunk the harder edge
// shows, but among leaves no judge could tell which was which, and they are most of what is
// coloured on the island.
/** The define a leaf's material has (leaf-light.ts). */
export const SHADOW_ON_A_LEAF = 'SHADOW_ON_A_LEAF';
// prettier-ignore
const NINE_READS_OR_FOUR = [
  '#if defined( SHADOWMAP_TYPE_PCF )',
  `#ifdef ${SHADOW_ON_A_LEAF}`,
  'vec2 smT = 1.0 / shadowMapSize; vec2 smP = shadowCoord.xy * shadowMapSize - 0.5; vec2 smF = fract( smP ); vec2 smC = ( floor( smP ) + 0.5 ) * smT;',
  'shadow = mix( mix( texture2DCompare( shadowMap, smC, shadowCoord.z ), texture2DCompare( shadowMap, smC + vec2( smT.x, 0.0 ), shadowCoord.z ), smF.x ), mix( texture2DCompare( shadowMap, smC + vec2( 0.0, smT.y ), shadowCoord.z ), texture2DCompare( shadowMap, smC + smT, shadowCoord.z ), smF.x ), smF.y );',
  '#else',
  'vec2 smT = 1.0 / shadowMapSize; vec2 smP = shadowCoord.xy * shadowMapSize; vec2 smF = fract( smP ); vec2 smC = ( floor( smP ) + 0.5 ) * smT;',
  'vec3 smW = vec3( 1.0 - smF.x, 1.0, smF.x );',
  'float smA = dot( smW, vec3( texture2DCompare( shadowMap, smC + vec2( - smT.x, - smT.y ), shadowCoord.z ), texture2DCompare( shadowMap, smC + vec2( 0.0, - smT.y ), shadowCoord.z ), texture2DCompare( shadowMap, smC + vec2( smT.x, - smT.y ), shadowCoord.z ) ) );',
  'float smB = dot( smW, vec3( texture2DCompare( shadowMap, smC + vec2( - smT.x, 0.0 ), shadowCoord.z ), texture2DCompare( shadowMap, smC, shadowCoord.z ), texture2DCompare( shadowMap, smC + vec2( smT.x, 0.0 ), shadowCoord.z ) ) );',
  'float smD = dot( smW, vec3( texture2DCompare( shadowMap, smC + vec2( - smT.x, smT.y ), shadowCoord.z ), texture2DCompare( shadowMap, smC + vec2( 0.0, smT.y ), shadowCoord.z ), texture2DCompare( shadowMap, smC + vec2( smT.x, smT.y ), shadowCoord.z ) ) );',
  'shadow = dot( vec3( 1.0 - smF.y, 1.0, smF.y ), vec3( smA, smB, smD ) ) * 0.25;',
  '#endif',
  '',
].join('\n');
const SEVENTEEN_READS =
  /#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?(?=#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/;

// 2. "And", asked plainly. three.js asks whether a point is inside the lamp's picture by gathering
// comparisons into a vector of yes and no and asking whether all of it is yes. On that phone the
// answer is no for every point: the picture is never read, and nothing takes a shadow. (Its
// Phong, Standard and Toon lighting asks of a lamp and a thing in the same way.) Asked with a
// plain "and", as three.js itself has asked since, the phone answers rightly.
const INSIDE_BY_VECTORS =
  /bvec4 inFrustumVec[^;]*;[\s\S]*?bool frustumTest = all\( frustumTestVec \);/;
const INSIDE_PLAINLY =
  'bool frustumTest = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0;';
const LIT_AND_TAKING_BY_VECTORS = /all\( bvec2\( directLight\.visible, receiveShadow \) \)/g;
const LIT_AND_TAKING_PLAINLY = '( directLight.visible && receiveShadow )';

// 3. The picture named by itself. three.js names a lamp's shadow picture to a shader as a list of
// pictures, of one for one lamp. With more than one shader reading shadows so named, that phone's
// driver loses the graphics context within seconds, as other three.js pages have found there;
// named by itself, the whole island reads them and holds. (three.js still has a list to hand
// over: tools/three-patches-plugin.ts has it hand the first.) A second lamp that cast would need
// a name of its own: a shader built for two does not compile, and says so.
const A_LIST_OF_PICTURES = 'uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];';
const ONE_PICTURE = [
  '#if NUM_DIR_LIGHT_SHADOWS > 1',
  "#error the sun's shadow picture is named by itself, and here are two lamps that cast (shadow-reading.ts)",
  '#endif',
  'uniform sampler2D directionalShadowMap;',
].join('\n');
const FROM_THE_LIST = /getShadow\( directionalShadowMap\[ i \], /g;
const BY_ITSELF = 'getShadow( directionalShadowMap, ';

// 4. A thing that takes no shadow reads none. three.js asks `takes ? the reading : 1`, and a
// driver may do the reading whatever the answer. With the question put in front of it as a
// branch, a view full of palms, which take none, was 1 to 1.7 ms a frame the quicker on that
// phone (6 December 2026: only just more than chance, by the measure's own spread). It changes no
// picture.
const TAKEN_OR_ONE =
  /shadow \*= receiveShadow \? (getShadow\( directionalShadowMap, [^;]*?\)) : 1\.0;/;
const LIT_AND_TAKEN_OR_ONE =
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap, [^;]*?\)) : 1\.0;/;

/** (nothing is left unchanged silently: a three.js whose text is not as expected stops here) */
function change(piece: string, from: string | RegExp, to: string): string {
  const found = typeof from === 'string' ? piece.includes(from) : piece.search(from) >= 0;
  if (!found) throw new Error(`three.js's shadow shaders have no "${String(from)}" to change`);
  return piece.replace(from, () => to);
}

/** The same, with what `from` caught in its brackets put where `to` says `$1`. */
function changeKeeping(piece: string, from: RegExp, to: string): string {
  if (piece.search(from) < 0) {
    throw new Error(`three.js's shadow shaders have no "${String(from)}" to change`);
  }
  return piece.replace(from, to);
}

/**
 * Has every material made afterwards read its shadows so. A three.js whose shader text is not as
 * expected stops here: a phone that takes no shadows, or loses its picture, says nothing of why.
 */
export function readShadowsAsTheIslandDoes(): void {
  let reading = ShaderChunk.shadowmap_pars_fragment;
  reading = change(reading, SEVENTEEN_READS, NINE_READS_OR_FOUR);
  reading = change(reading, INSIDE_BY_VECTORS, INSIDE_PLAINLY);
  reading = change(reading, A_LIST_OF_PICTURES, ONE_PICTURE);
  ShaderChunk.shadowmap_pars_fragment = reading;

  ShaderChunk.shadowmask_pars_fragment = changeKeeping(
    change(ShaderChunk.shadowmask_pars_fragment, FROM_THE_LIST, BY_ITSELF),
    TAKEN_OR_ONE,
    'if ( receiveShadow ) shadow *= $1;',
  );
  // (the island's own materials are all Lambert, which this piece is no part of: it is changed so
  // that a material of another kind, if one is ever added, reads shadows as the rest do)
  ShaderChunk.lights_fragment_begin = changeKeeping(
    change(
      change(ShaderChunk.lights_fragment_begin, LIT_AND_TAKING_BY_VECTORS, LIT_AND_TAKING_PLAINLY),
      FROM_THE_LIST,
      BY_ITSELF,
    ),
    LIT_AND_TAKEN_OR_ONE,
    'if ( directLight.visible && receiveShadow ) directLight.color *= $1;',
  );
}
