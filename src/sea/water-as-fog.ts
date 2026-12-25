import { ShaderChunk, ShaderLib, type Material } from 'three';
import onTheScreen from '../shaders/shared/on-the-screen.glsl';
import depthInSeaPicture from '../shaders/shared/depth-in-sea-picture.glsl';
import raisedThroughSurface from '../shaders/shared/raised-through-surface.glsl';
import throughWater from '../shaders/shared/through-water.glsl';

// To an eye under water, the water between it and a thing is what fog is in air, with two
// differences: it takes red long before it takes blue, and its own light is brighter looking up
// than down (through-water.glsl). three.js fogs every material it draws by one rule of its own,
// so that rule is given a second case here, for every material made afterwards: the ground, the
// rocks, the coral, the plants and the animals all go into the distance alike, and none needs to
// be told.
//
// three.js hands a material the fog's colour, where it begins and where it ends, and nothing
// else. So being under water is said with what there is: a fog that begins behind the eye, which
// no fog in air does. (Another kind of fog would say it more plainly, but three.js compiles every
// shader again when the kind of fog changes: a long stumble on a phone at every dive.) Under
// water the fog's colour is the water's colour looking level, and where it ends means nothing.
//
// And it is the last thing any of them does, so it ends with what is done to all that goes onto the screen
// (shaders/shared/on-the-screen.glsl).
//
// The same place in every material does two things more, while the picture of what is under the
// sea is drawn for the sea's surface to read (under-water-picture.ts). Into that picture each
// thing writes, beside its colour, how deep under the sea it lies (depth-in-sea-picture.glsl):
// the surface draws the water over each thing by that. And in that picture every corner of every
// thing under the sea is drawn on the line it seems to lie on through the surface, and what
// stands a little out of the sea lower by the same rule (raised-through-surface.glsl), so that
// the picture holds what the eye would see through a flat sea. (In the picture only. On the
// screen things stand where they are: moved there, the far floor of the reef stood up out of the
// troughs of the waves.) For these a material must know
// four numbers that three.js does not hand it: how high the eye is above the still sea, whether
// it is the picture that is being drawn, how strongly the sea bends light as a share of what
// water does (all of it, but for a debug slider), and how high the eye is above the level the raising takes the sea to lie at
// (the still sea's, but lifted with a swimmer whom a wave lifts: under-water-picture.ts). They
// are one uniform, whose value is one array that every material shares: three.js copies a
// material's uniforms when it first compiles it, but an array of this kind it hands over as it
// is, so what is written into it reaches them all (docs/DEVICE_NOTES.md).

/** Where the scene's fog begins while the eye is under water (under-water.ts sets it). */
export const FOG_BEGINS_UNDER_WATER = -1;

/** The least that is still counted as showing: a small part of a screen's smallest step, for what lies in full sun is brighter than white. */
const LEAST_THAT_SHOWS = 1 / 255 / 32;

/** Further off than this (m) an eye under water sees the water alone, whatever stands there: by the water's own numbers (through-water.glsl). */
export const WATER_HIDES_BEYOND = Math.log(1 / LEAST_THAT_SHOWS) / Math.min(...takenEachMetre());

/** The share of red, green and blue light that a metre of water takes, as the shader has it. */
function takenEachMetre(): number[] {
  const written = /WATER_TAKES_A_METRE\s*=\s*vec3\(([^)]*)\)/.exec(throughWater)?.[1];
  if (written === undefined) throw new Error('through-water.glsl does not say what water takes');
  return written.split(',').map(Number);
}

/**
 * The define of a material that draws only what stands clear of the sea. An eye under water is
 * shown none of that, nor is it drawn into the picture: air's fog is all it needs, and that goes by
 * how far off a dot is, which no corner has to hand on.
 */
const NEVER_IN_THE_SEA = 'NEVER_IN_THE_SEA';

/** Says of a material whether it draws nothing but what stands clear of the sea. */
export function isNeverInTheSea(material: Material, isSo: boolean): void {
  if ((material.defines?.[NEVER_IN_THE_SEA] === '') === isSo) return;
  // (three.js leaves out of a shader what is defined as false)
  material.defines = { ...material.defines, [NEVER_IN_THE_SEA]: isSo ? '' : false };
  material.needsUpdate = true;
}

// Where the point is from the eye, in the eye's own axes. That is where it truly is, and the fog
// and the depth written into the picture go by it. (Those three numbers are all that goes on to
// the fragment shader: how far off the point is and how high above the eye are both in them. Handed
// on too, they were two numbers more for every corner of a frame.) Then, in the picture of what is
// under the sea, the point is drawn on the line it seems to lie on (three.js has placed it
// already: it is placed again). (Only then is that line worked out: it was worked out for every
// corner of everything drawn onto the screen too, and multiplied by nought.) It is the last thing a vertex shader of three.js's does, and
// nothing after it reads the place. How far it was moved goes on to the fragment shader, for
// the ground, which there works out which point of itself each dot shows
// (shaders/shared/seen-through-surface.glsl).
const PLACE_FROM_EYE = `
#if defined( USE_FOG ) && ! defined( ${NEVER_IN_THE_SEA} )
	vec3 worldUpFromEye = viewMatrix[ 1 ].xyz;
	float aboveEye = dot( mvPosition.xyz, worldUpFromEye );
	vPlaceFromEye = mvPosition.xyz;
	vec3 alongLevel = mvPosition.xyz - worldUpFromEye * aboveEye;
	vec2 drawnThrough = vec2( 0.0 );
	if ( intoSeaPicture.y > 0.5 ) drawnThrough = drawnThroughSurface(
		dot( alongLevel, alongLevel ), - ( aboveEye + intoSeaPicture.w ), intoSeaPicture.w,
		bentLeavingSea( intoSeaPicture.z ) );
	vMovedInPicture = alongLevel * drawnThrough.x + worldUpFromEye * drawnThrough.y;
	mvPosition.xyz += vMovedInPicture;
	gl_Position = projectionMatrix * mvPosition;
#endif`;

// (The second column of the view matrix is the world's up as the eye sees it.)
const SEEN_THROUGH_WATER = `
#if defined( USE_FOG ) && defined( ${NEVER_IN_THE_SEA} )
	gl_FragColor.rgb = onTheScreen( mix( gl_FragColor.rgb, fogColor, smoothstep( fogNear, fogFar, METRES_BEFORE_THE_EYE ) ) );
#elif defined( USE_FOG )
	float aboveEye = dot( vPlaceFromEye, viewMatrix[ 1 ].xyz );
	#ifndef FOG_EXP2
		if ( fogNear < 0.0 ) {
			float metresOfWater = length( vPlaceFromEye );
			gl_FragColor.rgb = seenThroughWater( gl_FragColor.rgb, fogColor, metresOfWater,
				aboveEye / max( metresOfWater, 1e-3 ) );
			gl_FragColor.rgb = onTheScreen( gl_FragColor.rgb );
		} else {
			gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( fogNear, fogFar, METRES_BEFORE_THE_EYE ) );
			if ( intoSeaPicture.y > 0.5 ) {
				gl_FragColor.a = depthAsHeld( - ( aboveEye + intoSeaPicture.x ) );
			} else {
				gl_FragColor.rgb = onTheScreen( gl_FragColor.rgb );
			}
		}
	#else
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor,
			1.0 - exp( - fogDensity * fogDensity * vPlaceFromEye.z * vPlaceFromEye.z ) );
	#endif
#endif`;

/** What three.js's fog hands on from a corner to a dot, and what goes in its place. */
const HOW_FAR_OFF = 'varying float fogDepth;';
const WHERE_FROM_EYE = `
#ifndef ${NEVER_IN_THE_SEA}
	varying vec3 vPlaceFromEye;
	varying vec3 vMovedInPicture;
#endif
	uniform vec4 intoSeaPicture;`;
/** What a dot shows is this far before the eye, for any fragment shader with the fog in it. (Of what is never in the sea the graphics card itself knows it.) */
const HOW_FAR_BEFORE_THE_EYE = `
#ifdef ${NEVER_IN_THE_SEA}
	#define METRES_BEFORE_THE_EYE ( 1.0 / gl_FragCoord.w )
#else
	#define METRES_BEFORE_THE_EYE ( - vPlaceFromEye.z )
#endif`;

/** What every material is told, for drawing the picture of what is under the sea. */
export interface IntoSeaPicture {
  /**
   * While the picture is drawn: `eyeOverSea` is how high the eye is above the still sea, in
   * metres. Then each thing writes its depth under the still sea beside its colour, and is
   * drawn where it seems to be through a flat sea that lies `eyeOverRaisingLevel` under the eye
   * and bends light `raisingShare` as strongly as water does, which is 1 but for a debug slider.
   */
  begin(eyeOverSea: number, eyeOverRaisingLevel: number, raisingShare: number): void;
  end(): void;
}

/**
 * Gives three.js's fog its cases for water, for every material made afterwards. In air, drawn to
 * the screen, nothing changes. A three.js whose fog is not written as expected stops here.
 */
export function useWaterAsFog(): IntoSeaPicture {
  const numbers = new Float32Array(4);
  const intoSeaPicture: IntoSeaPicture = {
    begin(eyeOverSea, eyeOverRaisingLevel, raisingShare) {
      numbers[0] = eyeOverSea;
      numbers[1] = 1;
      numbers[2] = raisingShare;
      numbers[3] = eyeOverRaisingLevel;
    },
    end() {
      numbers[1] = 0;
    },
  };
  const isAsExpected =
    ShaderChunk.fog_pars_vertex.includes(HOW_FAR_OFF) &&
    ShaderChunk.fog_vertex.includes('fogDepth = - mvPosition.z;') &&
    ShaderChunk.fog_pars_fragment.includes(HOW_FAR_OFF) &&
    ShaderChunk.fog_pars_fragment.includes('uniform float fogNear;') &&
    ShaderChunk.fog_fragment.includes('smoothstep( fogNear, fogFar, fogDepth )');
  if (!isAsExpected) throw new Error("three.js's fog is not written as expected");

  ShaderChunk.fog_pars_vertex = `${ShaderChunk.fog_pars_vertex.replace(HOW_FAR_OFF, WHERE_FROM_EYE)}\n${raisedThroughSurface}\n`;
  ShaderChunk.fog_vertex = PLACE_FROM_EYE;
  ShaderChunk.fog_pars_fragment = `${ShaderChunk.fog_pars_fragment.replace(HOW_FAR_OFF, WHERE_FROM_EYE + HOW_FAR_BEFORE_THE_EYE)}\n${throughWater}\n${depthInSeaPicture}\n${onTheScreen}\n`;
  ShaderChunk.fog_fragment = SEEN_THROUGH_WATER;
  // (every kind of material three.js has: each takes its uniforms from its own list of them)
  for (const kind of Object.values(ShaderLib)) {
    kind.uniforms.intoSeaPicture = { value: numbers };
  }
  return intoSeaPicture;
}
