import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import { glslFloat } from '../shaders/defines';
import { canDrawHalfFloats, createPicturePainter } from '../shaders/picture-drawn-once';
import stateShader from './crest-state-picture.frag.glsl';
import { seaConfig } from './sea-config';

// How the wave stands all along its crest at this moment, worked out once a frame for directions
// round the atoll: how it breaks, and how high the sea stands at its crest and at the foot of its
// front. The breaker's mesh and its cloud of puffs read it (crest-state.glsl), whose every corner
// once asked the wave model for the same: from the beach some thirty thousand corners, where the
// picture has six thousand dots.

export interface CrestStatePictureDependencies {
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: it reads the waves' and sets uCrestState and uCrestStateCentre. */
  uniforms: Record<string, IUniform> & {
    uCrestState: { value: Texture | null };
    uCrestStateCentre: { value: number };
  };
  /** The defines breaker-front.glsl needs (water-materials.ts). */
  breakerDefines: Readonly<Record<string, string>>;
}

export interface CrestStatePicture {
  /** Once a frame, when the waves and the eye are where the frame is drawn from. */
  update(eye: Vector3): void;
}

const config = seaConfig.crestStatePicture;
/** Rows down it (crest-state.glsl). */
const ROWS = 6;

/** What a shader that includes crest-state.glsl needs to know of the picture. */
export const crestStateDefines: Readonly<Record<string, string>> = {
  CREST_STATE_GATHERS: glslFloat(config.gathers),
};

/** Null where the graphics card cannot draw into pictures of half floats: each corner then works it out for itself. */
export function createCrestStatePicture(
  dependencies: CrestStatePictureDependencies,
): CrestStatePicture | null {
  const { renderer, uniforms, breakerDefines } = dependencies;
  if (!canDrawHalfFloats(renderer)) return null;

  const picture = new WebGLRenderTarget(config.directions, ROWS, {
    format: RGBAFormat,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping,
    wrapT: ClampToEdgeWrapping,
    generateMipmaps: false,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const painter = createPicturePainter(renderer, {
    fragmentShader: stateShader,
    defines: { ...breakerDefines, CREST_STATE_DOTS: glslFloat(config.directions) },
    uniforms: { ...uniforms },
  });
  uniforms.uCrestState.value = picture.texture;

  return {
    update(eye) {
      uniforms.uCrestStateCentre.value = Math.atan2(eye.z, eye.x);
      painter.paint(picture);
    },
  };
}
