import {
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector3,
  type IUniform,
  type Matrix4,
  type MeshLambertMaterial,
} from 'three';
import { smoothstep } from '../../core/maths';
import { palmsConfig } from './palms-config';
import { blownBy, PALMS_SWAY_WITHIN, THE_WINDS_WAY, windDrawnAt } from './wind-in-plants';

// How a palm's frond hangs and blows, in its vertex shader. The strip it is drawn on is one shape
// (palm-shapes.ts); here its leaflets are let hang from its rib, by the world's own down and not
// the frond's, and the wind bends the rib and streams the leaflets out to the lee. Everything is
// turned about where it is joined, and nothing is moved further from there than it was: a frond
// neither stretches nor leaves its trunk. (It was a wave added to each corner's height, by its
// place along the frond: at a full wind the fronds nodded in place, every leaflet held out flat
// from its rib, and no wind had a direction.)
//
// The trunk is a rod held at its foot: it leans down the wind as one curve, straightens between
// gusts and sways at its own slow beat, and its crown goes with its top and is tipped by it.

/** The rib of the strip, and how its halves hang from it, as shares of a frond's length: palm-shapes.ts lays its corners by the same. */
export const FROND_LINE = { along: [1, -0.2], up: [0.5, -0.92], halvesHang: [0.42, 0.6] } as const;

/** A trunk's radius where its shape is as thick as the usual (m). */
export const TRUNK_RADIUS = 0.2;

/** Of a push straight against a frond or a leaflet, so much turns it aside and does not fold it. */
const TURNED_ASIDE = 0.72;

/** A frond hangs beside its trunk, and is held off by it, from about so steep to so steep (the sine of its pitch below level). */
const HANGS = [0.25, 0.7] as const;

const inGlsl = (value: number) => value.toFixed(4);

/** The attribute that tells each corner of a trunk's shape where its crown is: outwards and up, in the trunk's own plane. */
export const CROWN_AT_ATTRIBUTE = 'crownAt';

/**
 * How far the wind has moved a palm's crown from where it is in a calm, over the ground: by the
 * crown's own place alone, so that a trunk and the fronds on it, which are drawn apart, agree.
 */
function palmLeans(): string {
  const { from, leans, rings, beats } = palmsConfig.sways;
  const atTenMetres = (10 - from) ** 1.5;
  return `
vec2 palmLeans( vec3 crown ) {
 float high = max( crown.y - ${inGlsl(from)}, 0.0 ), root = sqrt( high );
 float itsOwn = dot( crown.xz, vec2( 1.7, 2.9 ) );
 float beat = uTime * ( ${inGlsl(beats)} / max( root, 1.0 ) );
 float rings = ${inGlsl(rings)} * uWind * ( 0.65 + 0.35 * sin( uTime * 0.31 + itsOwn * 1.3 ) );
 return ( vec2( - 0.96, 0.26 ) * ( ${inGlsl(1 - rings)} * gustAt( crown.xz ) + rings * sin( beat + itsOwn ) )
  + vec2( 0.26, 0.96 ) * ( 0.5 * rings * sin( beat * 0.93 + itsOwn * 1.7 ) ) ) * ( ${inGlsl(leans / atTenMetres)} * high * root );
}
`;
}

/**
 * Works out `frondAt`, a corner's place in the frond's own shape, and `frondFaces`, which way it
 * faces there. Of its shadow, drawn twice a second, only what the wind does steadily: moved on
 * by each gust, a crown's shadow would jump about on the sand. (`ribInTheWind` does as this does
 * for the rib, in the program: the two are changed together.)
 */
function frondLies(isItsShadow: boolean): string {
  const { hangs, bends, streams, bobs, shivers } = palmsConfig.fronds.inTheWind;
  const { along, up, halvesHang } = FROND_LINE;
  return `
 mat3 lies = mat3( instanceMatrix );
 vec3 size = vec3( dot( lies[0], lies[0] ), dot( lies[1], lies[1] ), dot( lies[2], lies[2] ) );
 vec2 crown = instanceMatrix[3].xz;
 float palmsOwn = fract( sin( dot( crown, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
 float frondsOwn = dot( instanceMatrix[0].xyz, vec3( 9.1, 5.3, 7.7 ) );
 float side = sign( position.z );
 float halfHangs = ${inGlsl(halvesHang[0])} + ${inGlsl(halvesHang[1])} * uv.x;
 vec3 rib = lies * vec3( position.x, position.y + halfHangs * abs( position.z ), 0.0 );
 vec3 leaflet = lies * vec3( 0.0, - halfHangs * abs( position.z ), position.z );
 float stands = lies[0].y * inversesqrt( size.x );
 // (a small palm's fronds are short and stiff)
 float grown = smoothstep( 0.1, 0.8, size.x );
 float ribLong = length( rib ), leafletLong = length( leaflet );
 float blows = uWind;
 vec3 bobbed = vec3( 0.0 ), shivered = vec3( 0.0 );
${
  isItsShadow
    ? ''
    : ` float windDrawn = ${windDrawnAt('( modelViewMatrix * instanceMatrix[3] ).xyz', PALMS_SWAY_WITHIN)};
 if ( windDrawn > 0.0 ) {
  blows = mix( uWind, gustAt( crown ), windDrawn );
  bobbed = vec3( 0.35 * sin( uTime * 1.31 + frondsOwn * 1.7 ), sin( uTime * 1.9 + frondsOwn - uv.x * 0.7 ), 0.6 * sin( uTime * 1.57 + frondsOwn * 0.7 ) ) * ( ${inGlsl(bobs)} * uWind * windDrawn );
  // (each bunch of leaflets on a beat of its own: one wave ran down the frond from foot to tip)
  shivered = vec3( 0.3, 1.0, 0.7 ) * sin( uTime * 7.3 + frondsOwn * 3.0 + uv.x * 41.0 + side * 2.0 ) * ( ${inGlsl(shivers)} * blows * windDrawn );
 }`
}
 vec3 bent = THE_WINDS_WAY * ( ${inGlsl(bends)} * blows * grown ) + bobbed;
 vec3 hung = vec3( 0.0, - mix( ${inGlsl(hangs[0])}, ${inGlsl(hangs[1])}, palmsOwn ) * mix( 1.35, 0.3, smoothstep( - 0.3, 0.85, stands ) ) * mix( 0.4, 1.0, grown ), 0.0 )
   + THE_WINDS_WAY * ( ${inGlsl(streams)} * blows ) + shivered;
 // (What faces the wind is turned aside by it, and not folded back through itself: at a full wind
 // a frond on the windward side was bent in a hairpin, its leaflets broken at every piece.)
 vec3 ribsWay = rib / max( ribLong, 1e-3 ), leafletsWay = leaflet / max( leafletLong, 1e-3 );
 bent -= ribsWay * ( ${inGlsl(TURNED_ASIDE)} * min( dot( bent, ribsWay ), 0.0 ) );
 // (And one that hangs down on the windward side is held off by the trunk.)
 vec3 outOfTheCrown = vec3( lies[0].x, 0.0, lies[0].z ) * inversesqrt( max( dot( lies[0].xz, lies[0].xz ), 1e-6 ) );
 bent -= outOfTheCrown * ( smoothstep( ${inGlsl(HANGS[0])}, ${inGlsl(HANGS[1])}, - stands ) * min( dot( bent, outOfTheCrown ), 0.0 ) );
 hung -= leafletsWay * ( ${inGlsl(TURNED_ASIDE)} * min( dot( hung, leafletsWay ), 0.0 ) );
 // (nothing at the rib's foot, where both are of no length, and no division by it)
 rib = ribLong * normalize( rib + bent * ( ribLong * uv.x ) + vec3( 0.0, 1e-4, 0.0 ) );
 vec3 leafletRuns = normalize( leaflet + hung * leafletLong + vec3( 0.0, - 1e-4, 0.0 ) );
 vec3 frondAt = ( ( rib + leafletRuns * leafletLong ) * lies ) / size;
 vec3 runs = lies * vec3( ${inGlsl(along[0])} + ${inGlsl(3 * along[1])} * uv.x * uv.x, ${inGlsl(up[0])} + ${inGlsl(2 * up[1])} * uv.x, 0.0 );
 // (a strip's face, by the order of its corners, is its underside)
 vec3 frondFaces = cross( runs, mix( normalize( lies[2] ), leafletRuns * side, abs( side ) ) ) * lies;
`;
}

/**
 * Has the vertex shader that draws the fronds, or `isItsShadow` the one that draws their shadows,
 * hang and blow them so, going with their trunks' sway. (It needs `WIND_WORDS`.)
 */
export function frondBlown(vertexShader: string, isItsShadow = false): string {
  if (isItsShadow) {
    return vertexShader.replace(
      '#include <begin_vertex>',
      `${frondLies(true)} vec3 transformed = frondAt;`,
    );
  }
  // (The crown is moved with the trunk's top and tipped as that is, half as much again as the
  // lean by the trunk's length. Its light is worked out where it is without that, as a trunk's is.)
  return (
    palmLeans() +
    vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        `${frondLies(false)} vec3 objectNormal = frondFaces;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = frondAt;')
      .replace(
        '#include <project_vertex>',
        ` vec4 mvPosition = instanceMatrix * vec4( transformed, 1.0 );
 vec3 fromTheCrown = mvPosition.xyz - instanceMatrix[3].xyz;
 vec2 leans = palmLeans( instanceMatrix[3].xyz ) * windDrawn;
 vec2 tips = leans * ( 1.5 / max( instanceMatrix[3].y - ${inGlsl(GROUND_UNDER_A_PALM)}, 1.0 ) );
 mvPosition.xyz += vec3( leans.x + tips.x * fromTheCrown.y, - dot( tips, fromTheCrown.xz ), leans.y + tips.y * fromTheCrown.y );
 mvPosition = modelViewMatrix * mvPosition;
 gl_Position = projectionMatrix * mvPosition;`,
      )
  );
}

/**
 * Places along the rib of a frond, evenly from its foot to its tip, as a steady wind of so much
 * holds it: what `frondLies` does with the wind's gusts and its bobbing left out, for what must
 * be known when the palms are planted.
 */
export function ribInTheWind(frond: Matrix4, wind: number, places: number): Vector3[] {
  const { length, inTheWind } = palmsConfig.fronds;
  const { along, up } = FROND_LINE;
  const foot = new Vector3().setFromMatrixPosition(frond);
  const itsWay = new Vector3().setFromMatrixColumn(frond, 0);
  const size = itsWay.length();
  const outOfTheCrown = new Vector3(itsWay.x, 0, itsWay.z).normalize();
  const heldOff = smoothstep(HANGS[0], HANGS[1], -itsWay.y / size);
  const bends = inTheWind.bends * wind * smoothstep(0.1, 0.8, size * size);
  return Array.from({ length: places }, (_, place) => {
    const u = (place + 1) / places;
    const rib = new Vector3(
      length * (along[0] * u + along[1] * u ** 3),
      length * (up[0] * u + up[1] * u ** 2),
      0,
    )
      .applyMatrix4(frond)
      .sub(foot);
    const long = rib.length();
    const runs = rib.clone().divideScalar(long);
    const bent = new Vector3(...THE_WINDS_WAY).multiplyScalar(bends);
    bent.addScaledVector(runs, -TURNED_ASIDE * Math.min(bent.dot(runs), 0));
    bent.addScaledVector(outOfTheCrown, -heldOff * Math.min(bent.dot(outOfTheCrown), 0));
    return rib
      .addScaledVector(bent, long * u)
      .normalize()
      .multiplyScalar(long)
      .add(foot);
  });
}

/** About how high over the sea the ground is that palms stand on (m), for how far up its trunk a crown is. */
const GROUND_UNDER_A_PALM = 2.5;

/** Works out `stands`, a corner of a trunk's shape as this palm has it, before any wind: for the trunk and for its shadow. */
function itsOwnBuild(): string {
  const { slimmer, bows, winds, bunchesBorne } = palmsConfig.trunkOfItsOwn;
  return `
 float trunksOwn = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
 vec4 others = fract( trunksOwn * vec4( 7.13, 17.31, 31.7, 57.9 ) );
 vec3 stands = position;
 // (uv.x is how far up the trunk a corner of its bark is, and -1 for what hangs under the crown)
 float isBark = step( - 0.5, uv.x );
 stands -= normal * ( isBark * mix( ${slimmer.map(inGlsl).join(', ')}, others.x ) * ( ${inGlsl(TRUNK_RADIUS * 1.25)} - ${inGlsl(TRUNK_RADIUS * 0.62)} * uv.x ) );
 stands.z += ( others.y - 0.5 ) * ${inGlsl(2 * bows)} * sin( PI * uv.x );
 stands.x += ( others.z - 0.5 ) * ${inGlsl(2 * winds)} * sin( 2.0 * PI * uv.x );
 // (a bunch it does not bear is drawn at no size)
 float isBunch = step( uv.y, - 1.5 );
 stands = mix( stands, vec3( 0.0 ), isBunch * step( ${inGlsl(bunchesBorne)}, fract( trunksOwn * 91.3 - uv.y * 0.618 ) ) );
`;
}

/**
 * Has the palms' bark material draw each trunk with a build of its own: more or less slender than
 * its shape, bowed a little to one side between its foot and its crown, bearing some of its
 * shape's bunches of nuts and not others; and swaying with its crown. (Four shapes of trunk stood
 * for every palm, and in a clump two of one shape were the same tree.) Its shadows are read where
 * it stands in a calm, for they are drawn twice a second: `trunksShadowMaterial` draws them so.
 */
export function trunksOfTheirOwn(
  material: MeshLambertMaterial,
  uniforms: Record<string, IUniform>,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  const nameBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${nameBefore()}, each of its own build`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    const withItsBuild = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `${itsOwnBuild()} vec3 transformed = stands;`,
    );
    // (a rod held at one end and pushed at the other bends so: by s * s * ( 3 - s ) / 2 of its
    // end's way, s being how far along it a place is)
    shader.vertexShader =
      `attribute vec2 ${CROWN_AT_ATTRIBUTE};\n${palmLeans()}` +
      withItsBuild.replace(
        '#include <project_vertex>',
        ` vColor.rgb *= mix( vec3( 1.0 ), vec3( ${palmsConfig.trunkOfItsOwn.heart.map(inGlsl).join(', ')} ), isBark * step( 0.97, uv.x ) );
 vec4 mvPosition = instanceMatrix * vec4( transformed, 1.0 );
 float windDrawn = ${windDrawnAt('( modelViewMatrix * mvPosition ).xyz', PALMS_SWAY_WITHIN)};
 float upIt = clamp( stands.y / ${CROWN_AT_ATTRIBUTE}.y, 0.0, 1.2 );
 vec3 itsCrown = ( instanceMatrix * vec4( ${CROWN_AT_ATTRIBUTE}, 0.0, 1.0 ) ).xyz;
 mvPosition.xz += palmLeans( itsCrown ) * ( windDrawn * upIt * upIt * ( 1.5 - 0.5 * upIt ) );
 mvPosition = modelViewMatrix * mvPosition;
 gl_Position = projectionMatrix * mvPosition;`,
      );
    blownBy(shader, uniforms);
  };
  return material;
}

/**
 * What the trunks' shadows are drawn with, each of its own build. (Drawn of the shape alone, a
 * slim or a bowed trunk stood up to a third of a metre from its own shadow.)
 */
export function trunksShadowMaterial(): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.customProgramCacheKey = () => 'the shadows of trunks each of its own build';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `${itsOwnBuild()} vec3 transformed = stands;`,
    );
  };
  return material;
}
