import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FULL_TURN } from '../core/maths';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { canDrawHalfFloats } from '../shaders/picture-drawn-once';
import wholePictureShader from '../sky/whole-picture.vert.glsl';
import stepShader from './foam-picture.frag.glsl';
import { seaConfig } from './sea-config';

// The foam the waves have left on the sea, kept in a picture that goes on from frame to frame: so
// foam lies where a wave made it, is carried in and out by the waves that follow, is drawn out
// into streaks, opens into lace and is gone. (It was once worked out afresh for every point from
// the clock, and could do none of that.) foam-picture.frag.glsl says what a dot holds and how it
// changes; the sea's shader reads it (water.frag.glsl).
//
// The picture holds the stretch of the ocean shore abreast of the eye (foam-picture-place.glsl).
// Where the eye moves along the shore the stretch goes with it, and a dot that comes to hold a new
// spot starts from what the last waves would have left there, by the clock: so does every dot when
// there is no picture before, or time has jumped. The tests' pictures, whose clock stands still,
// show that start and nothing of the rest.

export interface FoamPictureDependencies {
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: it reads the waves' and sets uFoam and uFoamCentre. */
  uniforms: Record<string, IUniform> & {
    uTime: { value: number };
    uFoam: { value: Texture | null };
    uFoamCentre: { value: number };
  };
  /** The wave model's defines (water-materials.ts). */
  waveDefines: Readonly<Record<string, string>>;
}

export interface FoamPicture {
  /** @param eyeDirection The direction from the atoll's centre in which the eye is. */
  update(eyeDirection: number): void;
  /** A debug switch: while it stands still the foam neither moves nor fades, to see what it costs. */
  standStill: (isStill: boolean) => void;
  readonly isStandingStill: boolean;
}

const config = seaConfig.foamPicture;

/** What a shader that reads the picture needs to know of it (foam-picture-place.glsl). */
export const foamPictureDefines: Readonly<Record<string, string>> = {
  FOAM_ALONG: glslFloat(config.along),
  FOAM_ACROSS: glslFloat(config.across),
  FOAM_UP_BEACH: glslFloat(config.upBeach),
  FOAM_TIMES_ROUND: glslFloat(config.timesRound),
};

/** Null where the graphics card cannot draw into pictures of half floats: the sea then keeps no foam. */
export function createFoamPicture(dependencies: FoamPictureDependencies): FoamPicture | null {
  const { renderer, uniforms, waveDefines } = dependencies;
  if (!canDrawHalfFloats(renderer)) return null;

  const [across, down] = config.dots;
  const newPicture = () =>
    new WebGLRenderTarget(across, down, {
      format: RGBAFormat,
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      // (round the atoll it joins up with itself)
      wrapS: RepeatWrapping,
      wrapT: ClampToEdgeWrapping,
      generateMipmaps: false,
      depthBuffer: false,
      stencilBuffer: false,
    });
  let picture = newPicture();
  let before = newPicture();

  const uFoamBefore = { value: before.texture };
  const uStep = { value: 0 };
  const uFoamCentreBefore = { value: 0 };
  const uStartsAfresh = { value: 1 };
  const material = new ShaderMaterial({
    uniforms: { ...uniforms, uFoamBefore, uStep, uFoamCentreBefore, uStartsAfresh },
    defines: { ...waveDefines, ...foamPictureDefines, FOAM_DOTS: glslVec2(across, down) },
    depthTest: false,
    depthWrite: false,
    vertexShader: wholePictureShader,
    fragmentShader: stepShader,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let drawnAt = Number.NaN;
  let isStill = false;
  // (the stretch held moves by whole dots, so that a dot holds the same spot for as long as it holds it)
  const directionsADot = FULL_TURN / config.timesRound / across;

  return {
    get isStandingStill() {
      return isStill;
    },
    standStill(still) {
      isStill = still;
    },

    update(eyeDirection) {
      if (isStill) return;
      const time = uniforms.uTime.value;
      const step = time - drawnAt;
      const isAfresh = !(step >= 0 && step < config.longestStep);
      const centre = Math.round(eyeDirection / directionsADot) * directionsADot;
      if (!isAfresh && step === 0 && centre === uniforms.uFoamCentre.value) return;

      uFoamCentreBefore.value = uniforms.uFoamCentre.value;
      uniforms.uFoamCentre.value = centre;
      uStep.value = isAfresh ? 0 : step;
      uStartsAfresh.value = isAfresh ? 1 : 0;
      drawnAt = time;

      [picture, before] = [before, picture];
      uFoamBefore.value = before.texture;
      const drawnIntoBefore = renderer.getRenderTarget();
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);
      renderer.setRenderTarget(drawnIntoBefore);
      uniforms.uFoam.value = picture.texture;
    },
  };
}
