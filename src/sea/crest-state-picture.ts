import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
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
//
// It is the one picture that corners read. A phone's card places the corners of one frame while it
// still colours the dots of the last; but corners that read a picture drawn in their own frame must
// wait for it, and it for all the colouring before it, so that the card did the two in turn. So each frame
// draws the picture for the next one, for the time that is due to be drawn at, and reads
// the one drawn a frame ago. Only where that one is for another time than the frame came to have (or the
// eye has leapt) is it drawn afresh and waited for: after a slow frame, as a tab comes back, or
// as the breaker comes into view again, for while none of it is drawn neither is the picture.

export interface CrestStatePictureDependencies {
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: it reads the waves' and sets uCrestState, uCrestStateCentre and uCrestStateLate. */
  uniforms: Record<string, IUniform> & {
    uTime: { value: number };
    uCrestState: { value: Texture | null };
    uCrestStateCentre: { value: number };
    uCrestStateLate: { value: number };
  };
  /** The defines breaker-front.glsl needs (water-materials.ts). */
  breakerDefines: Readonly<Record<string, string>>;
}

export interface CrestStatePicture {
  /**
   * Once a frame in which the breaker or its cloud is drawn, when the waves and the eye are where the frame is
   * drawn from: `untilNextFrame` is how long after it the next is expected, on the waves' clock (s).
   */
  update(eye: Vector3, untilNextFrame: number): void;
}

/** One of the two pictures, and the moment it was drawn for. */
interface StateAtAMoment {
  readonly picture: WebGLRenderTarget;
  time: number;
  /** Where the eye was as it was drawn, and the direction abreast of it, which the picture is centred on. */
  readonly eye: Vector3;
  centre: number;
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

  const newState = (): StateAtAMoment => ({
    picture: new WebGLRenderTarget(config.directions, ROWS, {
      format: RGBAFormat,
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      wrapS: ClampToEdgeWrapping,
      wrapT: ClampToEdgeWrapping,
      generateMipmaps: false,
      depthBuffer: false,
      stencilBuffer: false,
    }),
    time: Number.NaN,
    eye: new Vector3(),
    centre: 0,
  });
  let forThisFrame = newState();
  let forNextFrame = newState();

  const uDrawnFor = { value: 0 };
  const uCrestStateCentre = { value: 0 };
  const painter = createPicturePainter(renderer, {
    fragmentShader: stateShader,
    defines: { ...breakerDefines, CREST_STATE_DOTS: glslFloat(config.directions) },
    uniforms: { ...uniforms, uDrawnFor, uCrestStateCentre },
  });
  uniforms.uCrestState.value = forThisFrame.picture.texture;

  function draw(state: StateAtAMoment, time: number, eye: Vector3): void {
    state.time = time;
    state.eye.copy(eye);
    state.centre = Math.atan2(eye.z, eye.x);
    uDrawnFor.value = state.time;
    uCrestStateCentre.value = state.centre;
    painter.paint(state.picture);
  }

  /** (A picture not drawn yet is for no time, and serves none.) */
  const serves = (state: StateAtAMoment, time: number, eye: Vector3) =>
    Math.abs(state.time - time) <= config.servesWithin.seconds &&
    state.eye.distanceTo(eye) <= config.servesWithin.metres;

  return {
    update(eye, untilNextFrame) {
      const time = uniforms.uTime.value;
      [forThisFrame, forNextFrame] = [forNextFrame, forThisFrame];
      if (!serves(forThisFrame, time, eye)) draw(forThisFrame, time, eye);
      uniforms.uCrestState.value = forThisFrame.picture.texture;
      uniforms.uCrestStateCentre.value = forThisFrame.centre;
      uniforms.uCrestStateLate.value = time - forThisFrame.time;
      draw(forNextFrame, time + untilNextFrame, eye);
    },
  };
}
