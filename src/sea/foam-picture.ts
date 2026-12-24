import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FULL_TURN, lengthOfSides } from '../core/maths';
import type { IslandRadius } from '../world/landmarks';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { canDrawHalfFloats, createPicturePainter } from '../shaders/picture-drawn-once';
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
  islandRadius: IslandRadius;
  /** The wave model's defines (water-materials.ts). */
  waveDefines: Readonly<Record<string, string>>;
}

export interface FoamPicture {
  /** Once a frame, when the camera stands where the frame is drawn from. */
  update(eye: PerspectiveCamera): void;
  /** A debug switch: while it stands still the foam neither moves nor fades, to see what it costs. */
  standStill: (isStill: boolean) => void;
  readonly isStandingStill: boolean;
}

const config = seaConfig.foamPicture;

// Whether any of the stretch held is in view is asked along so many lines of sight, side by side
// over the map, at so many distances from the eye (m).
const LINES_OF_SIGHT = 15;
const ASKED_AT = [1.5, 4, 8, 14, 22, 32, 45, 60, 80, 110, 150, 200, 270, 360] as const;
/** Wider than the view by so much on either side (radians), for a frame that turns; and looking up or down more steeply than this, an eye sees every way. */
const TO_SPARE = 0.06;
const LOOKS_EVERY_WAY_ABOVE = 0.85;

/** What a shader that reads the picture needs to know of it (foam-picture-place.glsl). */
export const foamPictureDefines: Readonly<Record<string, string>> = {
  FOAM_ALONG: glslFloat(config.along),
  FOAM_ACROSS: glslFloat(config.across),
  FOAM_UP_BEACH: glslFloat(config.upBeach),
  FOAM_TIMES_ROUND: glslFloat(config.timesRound),
};

/** Null where the graphics card cannot draw into pictures of half floats: the sea then keeps no foam. */
export function createFoamPicture(dependencies: FoamPictureDependencies): FoamPicture | null {
  const { renderer, uniforms, islandRadius, waveDefines } = dependencies;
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
  const painter = createPicturePainter(renderer, {
    fragmentShader: stepShader,
    defines: { ...waveDefines, ...foamPictureDefines, FOAM_DOTS: glslVec2(across, down) },
    uniforms: { ...uniforms, uFoamBefore, uStep, uFoamCentreBefore, uStartsAfresh },
  });

  let drawnAt = Number.NaN;
  let isStill = false;
  // (the stretch held moves by whole dots, so that a dot holds the same spot for as long as it holds it)
  const directionsADot = FULL_TURN / config.timesRound / across;

  const looks = new Vector3();
  /** How far off the nearest of it in view is (m): endless if none is. */
  function nearestInView(eye: PerspectiveCamera, centre: number): number {
    const { x, z } = eye.position;
    eye.getWorldDirection(looks);
    if (Math.abs(looks.y) > LOOKS_EVERY_WAY_ABOVE) return 0;
    const level = Math.sqrt(1 - looks.y * looks.y);
    const halfAcross = Math.atan((Math.tan((eye.fov * Math.PI) / 360) * eye.aspect) / level);
    const heading = Math.atan2(looks.z, looks.x);
    for (const away of ASKED_AT) {
      for (let line = 0; line < LINES_OF_SIGHT; line++) {
        const aside = (2 * line) / (LINES_OF_SIGHT - 1) - 1;
        const way = heading + aside * (halfAcross + TO_SPARE);
        const [atX, atZ] = [x + Math.cos(way) * away, z + Math.sin(way) * away];
        const direction = Math.atan2(atZ, atX);
        const offshore = Math.sqrt(atX * atX + atZ * atZ) - islandRadius(direction);
        if (offshore < -config.upBeach || offshore > config.across - config.upBeach) continue;
        const turned = Math.abs(direction - centre) % FULL_TURN;
        const fromCentre = Math.min(turned, FULL_TURN - turned);
        if (fromCentre < FULL_TURN / config.timesRound / 2)
          return lengthOfSides(away, eye.position.y);
      }
    }
    return Infinity;
  }

  return {
    get isStandingStill() {
      return isStill;
    },
    standStill(still) {
      isStill = still;
    },

    update(eye) {
      if (isStill) return;
      const eyeDirection = Math.atan2(eye.position.z, eye.position.x);
      const time = uniforms.uTime.value;
      const step = time - drawnAt;
      const isAfresh = !(step >= 0 && step < config.longestStep);
      const centre = Math.round(eyeDirection / directionsADot) * directionsADot;
      if (!isAfresh && step === 0 && centre === uniforms.uFoamCentre.value) return;
      // Out of sight it is kept going, but seldom; and far off, at every second frame.
      const { unseen, farOff } = config.drawnAgainAfter;
      if (!isAfresh && step < unseen) {
        const nearest = nearestInView(eye, centre);
        if (nearest === Infinity || (nearest >= farOff.beyond && step < farOff.seconds)) return;
      }

      uFoamCentreBefore.value = uniforms.uFoamCentre.value;
      uniforms.uFoamCentre.value = centre;
      uStep.value = isAfresh ? 0 : step;
      uStartsAfresh.value = isAfresh ? 1 : 0;
      drawnAt = time;

      [picture, before] = [before, picture];
      uFoamBefore.value = before.texture;
      painter.paint(picture);
      uniforms.uFoam.value = picture.texture;
    },
  };
}
