import { ShaderChunk } from 'three';

// How every lit shader reads the sun's shadows: three.js 0.128's own lines, changed in six
// ways. Three are for the graphics driver of Ryan's phone, a Pixel 10, on which three.js's own
// took no shadow at all and, once they did, lost the graphics context
// (docs/DEVICE_NOTES.md, "Shadows on the Pixel 10", 27 to 30 November 2026). All six hold for
// one lamp that casts, which is what the island has (src/sky/lights.ts).

/** The pieces of three.js's shaders that are changed. */
export const SHADOW_READING_CHUNKS = [
  'shadowmap_pars_fragment',
  'shadowmap_pars_vertex',
  'shadowmap_vertex',
  'shadowmask_pars_fragment',
  'lights_fragment_begin',
  'packing',
] as const;

// 1. Smoother edges. three.js softens a shadow's edge by reading the shadows' picture 17 times
// for every dot it lights. These lines read it 9 times, weighted by where the dot falls between
// the picture's own dots, which gives an edge just as soft and smoother (no steps). And a leaf
// reads it 4 times, for an edge two dots wide and not three: on sand or a trunk the harder edge
// shows, but among leaves no judge could tell which was which, and they are most of what is
// coloured on the island.
/** The define a leaf's material has (leaf-light.ts). */
export const SHADOW_ON_A_LEAF = 'SHADOW_ON_A_LEAF';
const NINE_READS_OR_FOUR = [
  '#if defined( SHADOWMAP_TYPE_PCF )',
  'vec2 smT = 1.0 / shadowMapSize; vec2 smP = shadowCoord.xy * shadowMapSize;',
  `#ifdef ${SHADOW_ON_A_LEAF}`,
  'smP -= 0.5; vec2 smF = fract( smP ); vec2 smC = ( floor( smP ) + 0.5 ) * smT;',
  'shadow = mix( mix( litInOne( shadowMap, smC, shadowCoord.z, smHalf ), litInOne( shadowMap, smC + vec2( smT.x, 0.0 ), shadowCoord.z, smHalf ), smF.x ), mix( litInOne( shadowMap, smC + vec2( 0.0, smT.y ), shadowCoord.z, smHalf ), litInOne( shadowMap, smC + smT, shadowCoord.z, smHalf ), smF.x ), smF.y );',
  '#else',
  'vec2 smF = fract( smP ); vec2 smC = ( floor( smP ) + 0.5 ) * smT;',
  'vec2 smA = ( 1.0 - smF.x ) * litInBoth( shadowMap, smC - smT, smZ ) + litInBoth( shadowMap, smC + vec2( 0.0, - smT.y ), smZ ) + smF.x * litInBoth( shadowMap, smC + vec2( smT.x, - smT.y ), smZ );',
  'vec2 smB = ( 1.0 - smF.x ) * litInBoth( shadowMap, smC + vec2( - smT.x, 0.0 ), smZ ) + litInBoth( shadowMap, smC, smZ ) + smF.x * litInBoth( shadowMap, smC + vec2( smT.x, 0.0 ), smZ );',
  'vec2 smD = ( 1.0 - smF.x ) * litInBoth( shadowMap, smC + vec2( - smT.x, smT.y ), smZ ) + litInBoth( shadowMap, smC + vec2( 0.0, smT.y ), smZ ) + smF.x * litInBoth( shadowMap, smC + smT, smZ );',
  'vec2 smLit = ( 1.0 - smF.y ) * smA + smB + smF.y * smD;',
  'shadow = mix( smLit.x, smLit.y, smLean.w ) * 0.25;',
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
  /shadow \*= receiveShadow \? (getShadow\( directionalShadowMap, [^;]*\)) : 1\.0;/;
const LIT_AND_TAKEN_OR_ONE =
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap, [^;]*\)) : 1\.0;/;

// 5. Two drawings of the shadows in one picture (src/sky/creeping-shadows.ts): a depth is written in two of a
// dot's four colours, 65 thousand steps over 450 m, and a reading gives the depths of both. Both hold the ground
// at the same dots, and each thing the further off its place the higher it stands. So a dot has two depths of its
// own to compare, one for each drawing, and is lit by the one as much as the shadows have not yet
// gone over to the other. A leaf, which stands high, among others that would throw their
// shadows on it if it were looked for a hand's breadth beside itself, is looked for where the one drawing
// has it: which one, each hand's breadth of a crown decides at its own moment, and so its shadows change here and there all the while.
const PACKED_IN_FOUR =
  /vec4 packDepthToRGBA\( const in float v \) \{[\s\S]*?return r \* PackUpscale;\s*\}/;
const PACKED_IN_TWO = [
  'vec4 packDepthToRGBA( const in float v ) {',
  ' float steps = floor( clamp( v, 0.0, 1.0 ) * 65535.0 + 0.5 );',
  ' float high = floor( steps / 256.0 );',
  ' vec2 packed = vec2( high, steps - 256.0 * high ) / 255.0;',
  ' return packed.xyxy;',
  '}',
].join('\n');
const READS_ONE_DEPTH = 'float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {';
const READS_TWO_DEPTHS = [
  'const vec2 UNPACKED_FROM_TWO = vec2( 65280.0, 255.0 ) / 65535.0;',
  'vec2 litInBoth( sampler2D depths, vec2 uv, vec2 compare ) {',
  ' vec4 packed = texture2D( depths, uv );',
  ' return step( compare, vec2( dot( packed.xy, UNPACKED_FROM_TWO ), dot( packed.zw, UNPACKED_FROM_TWO ) ) );',
  '}',
  'float litInOne( sampler2D depths, vec2 uv, float compare, vec4 unpackedFromHalf ) {',
  ' return step( compare, dot( texture2D( depths, uv ), unpackedFromHalf ) );',
  '}',
  READS_ONE_DEPTH,
].join('\n');
const SIZE_IN_STRUCT = /struct DirectionalLightShadow \{[^}]*vec2 shadowMapSize;/;
const LEAN_IN_STRUCT = '$& vec4 shadowLean; vec4 shadowLevel;';
const BIASED = 'shadowCoord.z += shadowBias;';
const LEANT_AND_BIASED = [
  'vec4 smLean = directionalLightShadows[ 0 ].shadowLean;',
  'float smHeight = dot( directionalLightShadows[ 0 ].shadowLevel, vec4( shadowCoord.xyz, 1.0 ) );',
  BIASED,
  `#ifdef ${SHADOW_ON_A_LEAF}`,
  // (a hand's breadth is four of the picture's dots; the numbers spread the moments evenly, side by side)
  'float smMoment = fract( dot( floor( shadowCoord.xy * shadowMapSize * 0.25 ), vec2( 0.7548777, 0.5698403 ) ) );',
  'float smSecond = 1.0 - step( smLean.w, smMoment );',
  'shadowCoord.xyz += smLean.xyz * ( smHeight * ( smSecond - smLean.w ) );',
  'vec4 smHalf = vec4( UNPACKED_FROM_TWO * ( 1.0 - smSecond ), UNPACKED_FROM_TWO * smSecond );',
  '#else',
  'vec2 smZ = shadowCoord.z + smLean.z * smHeight * vec2( - smLean.w, 1.0 - smLean.w );',
  '#endif',
].join('\n');

// 6. Three numbers for where a corner lies in the shadows' picture, and not four. The fourth is what
// a lamp's place divides by, for a lamp that spreads its light as a camera's view spreads. The sun's
// rays run side by side, and theirs is 1 at every corner; and whatever a corner hands on, a phone writes out.
const FOUR_FOR_A_CORNER = 'varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];';
const THREE_FOR_A_CORNER = 'varying vec3 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];';
const ALL_FOUR_WORKED_OUT = '= directionalShadowMatrix[ i ] * shadowWorldPosition;';
const THREE_WORKED_OUT = '= ( directionalShadowMatrix[ i ] * shadowWorldPosition ).xyz;';
const READ_AT_FOUR = /vDirectionalShadowCoord\[ i \]/g;
/** Where a dot lies in the shadows' picture, as `getShadow` is told it. */
export const PLACE_IN_SHADOW_PICTURE = 'vec4( vDirectionalShadowCoord[ i ], 1.0 )';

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

const readAtThree = (piece: string) => change(piece, READ_AT_FOUR, PLACE_IN_SHADOW_PICTURE);

/**
 * Has every material made afterwards read its shadows so. A three.js whose shader text is not as
 * expected stops here: a phone that takes no shadows, or loses its picture, says nothing of why.
 */
export function readShadowsAsTheIslandDoes(): void {
  let reading = ShaderChunk.shadowmap_pars_fragment;
  reading = change(reading, SEVENTEEN_READS, NINE_READS_OR_FOUR);
  reading = change(reading, INSIDE_BY_VECTORS, INSIDE_PLAINLY);
  reading = change(reading, A_LIST_OF_PICTURES, ONE_PICTURE);
  reading = change(reading, READS_ONE_DEPTH, READS_TWO_DEPTHS);
  reading = changeKeeping(reading, SIZE_IN_STRUCT, LEAN_IN_STRUCT);
  reading = change(reading, BIASED, LEANT_AND_BIASED);
  reading = change(reading, FOUR_FOR_A_CORNER, THREE_FOR_A_CORNER);
  ShaderChunk.shadowmap_pars_fragment = reading;
  // (both of a shader's halves must say the same of what they are told)
  ShaderChunk.shadowmap_pars_vertex = change(
    changeKeeping(ShaderChunk.shadowmap_pars_vertex, SIZE_IN_STRUCT, LEAN_IN_STRUCT),
    FOUR_FOR_A_CORNER,
    THREE_FOR_A_CORNER,
  );
  ShaderChunk.shadowmap_vertex = change(
    ShaderChunk.shadowmap_vertex,
    ALL_FOUR_WORKED_OUT,
    THREE_WORKED_OUT,
  );
  ShaderChunk.packing = change(ShaderChunk.packing, PACKED_IN_FOUR, PACKED_IN_TWO);

  ShaderChunk.shadowmask_pars_fragment = changeKeeping(
    change(readAtThree(ShaderChunk.shadowmask_pars_fragment), FROM_THE_LIST, BY_ITSELF),
    TAKEN_OR_ONE,
    'if ( receiveShadow ) shadow *= $1;',
  );
  // (the island's own materials are all Lambert, which this piece is no part of: it is changed so
  // that a material of another kind, if one is ever added, reads shadows as the rest do)
  ShaderChunk.lights_fragment_begin = changeKeeping(
    change(
      change(
        readAtThree(ShaderChunk.lights_fragment_begin),
        LIT_AND_TAKING_BY_VECTORS,
        LIT_AND_TAKING_PLAINLY,
      ),
      FROM_THE_LIST,
      BY_ITSELF,
    ),
    LIT_AND_TAKEN_OR_ONE,
    'if ( directLight.visible && receiveShadow ) directLight.color *= $1;',
  );
}
