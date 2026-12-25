import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { glslFloat } from '../shaders/defines';
import { canDrawHalfFloats, createPicturePainter } from '../shaders/picture-drawn-once';
import { seaConfig } from './sea-config';
import stepShader from './swash-picture.frag.glsl';

// The swash: the sheet of water each wave throws up the beach, and what it leaves there. Where its
// edge stands is a matter of the direction from the atoll's centre alone, so it is worked out once
// a frame for each direction, into a picture four dots high, and the sand's shader draws the sheet
// from that (src/world/swash-on-sand.glsl). The waves' own timing says how high each runs and when
// (wave-timing/timing.glsl).

export interface SwashPictureDependencies {
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: it reads the waves' and uShoreRound, and sets uShoreNow. */
  uniforms: Record<string, IUniform> & {
    uTime: { value: number };
    uShoreRound: { value: Texture | null };
    uShoreNow: { value: Texture | null };
  };
  /** The wave model's defines (water-materials.ts). */
  waveDefines: Readonly<Record<string, string>>;
}

/** The rows of the picture, from the shore's own up: where a shader reads each (0 to 1). */
const ROWS = 4;

/**
 * What a sheet has wetted sinks into the sand from the top down, by so much height a second (m), and
 * the shine goes with it: the sand is drawn by it, and the picture keeps the trace that still shines
 * the highest. (By two numbers, the one it kept was at times the lower, and a wedge of wet sand was
 * dry from one frame to the next.)
 */
const TRACE_SINKS = 0.022;

/** (The sand's shader reads its foam by gradients of its own, which WebGL 1 leaves to an extension.) */
function canKeepSwash(renderer: WebGLRenderer): boolean {
  return renderer.capabilities.isWebGL2 && canDrawHalfFloats(renderer);
}

/** What the sand's shader needs to know to read it, or the shore's own picture where there is no such picture. */
export function swashDefines(renderer: WebGLRenderer): Readonly<Record<string, string>> {
  if (!canKeepSwash(renderer)) return { SWASH_ROW_OF_SHORE: glslFloat(0.5) };
  return {
    SWASH_KEPT: '',
    SWASH_ROW_OF_SHORE: glslFloat(0.5 / ROWS),
    SWASH_ROW_OF_SHEET: glslFloat(1.5 / ROWS),
    SWASH_ROW_OF_TRACE: glslFloat(2.5 / ROWS),
    SWASH_ROW_OF_NEXT_SHEET: glslFloat(3.5 / ROWS),
    SWASH_DIRECTIONS: glslFloat(seaConfig.shoreRoundPicture.size),
    TRACE_SINKS: glslFloat(TRACE_SINKS),
  };
}

/** Returns what draws the picture anew, once a frame, or null where the graphics card cannot draw it. */
export function createSwashPicture(dependencies: SwashPictureDependencies): (() => void) | null {
  const { renderer, uniforms, waveDefines } = dependencies;
  // (without it uShoreNow is the shore's own picture, and the ocean's beach has no sheet)
  uniforms.uShoreNow.value = uniforms.uShoreRound.value;
  if (!canKeepSwash(renderer)) return null;

  const directions = seaConfig.shoreRoundPicture.size;
  const picture = new WebGLRenderTarget(directions, ROWS, {
    format: RGBAFormat,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: ClampToEdgeWrapping,
    generateMipmaps: false,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const painter = createPicturePainter(renderer, {
    fragmentShader: stepShader,
    defines: {
      ...waveDefines,
      SWASH_DIRECTIONS: glslFloat(directions),
      TRACE_SINKS: glslFloat(TRACE_SINKS),
    },
    uniforms,
  });
  uniforms.uShoreNow.value = picture.texture;
  return () => {
    painter.paint(picture);
  };
}
