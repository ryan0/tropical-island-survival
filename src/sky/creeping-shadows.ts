import {
  Matrix4,
  Vector3,
  Vector4,
  type DirectionalLight,
  type DirectionalLightShadow,
  type Frustum,
  type WebGLRenderer,
} from 'three';
import type { ShadowsBox } from '../world/gathered-instances';
import { lightsConfig } from './lights-config';
import { createPlacedShadowsBox } from './placed-shadows-box';

// The shadows' picture is drawn afresh only when the sun has turned a third of a degree, about twice a
// second, for each drawing costs half as much again as a whole frame. Shown as they were drawn, every
// shadow on the ground stood still for half a second and then leapt, a tall palm's by most of a metre with
// the sun low. So the picture holds two drawings, the last and the one before it, a half of every dot each,
// and the shader goes from the one to the other as the sun turns on: what lies between the two edges
// darkens by degrees, and the shadow creeps. (The sun itself is half a degree across, and a real shadow's edge
// is as soft as two drawings a third of a degree apart.) It asks for no more drawings, no second picture, and
// no more readings: one reading gives both.
//
// For that both drawings must have the ground in the same dots. So they are drawn from one side (`from`, the
// lamp as it stood when the box was last placed), and for a sun that has turned since the world is leant: each
// thing is slid level by its height, until the sun's rays through it run along `from`. The ground stays where it is
// and a shadow falls where it should. Things that stand high are slid, and the shader slides them back
// (src/core/shadow-reading.ts). Where the box lies and how the world is leant in it is placed-shadows-box.ts.

/** What the shader is told besides three.js's own of a lamp's shadows (tools/three-patches-plugin.ts hands it over). */
interface TwoDrawings {
  /** How far the second drawing has a thing from the first for each metre it stands over the ground, in the picture's measure; and how much the second counts, 0 to 1. */
  lean: Vector4;
  /** With a place in the picture's measure: how high over the ground it stands. */
  level: Vector4;
}

export interface CreepingShadows {
  /**
   * Has the shadows follow the lamp. `isLive`: it shines enough to throw any. `half`: half the box's
   * width wanted; `middle`: where it is wanted.
   */
  follow(lampDirection: Vector3, isLive: boolean, half: number, middle: Vector3): void;
  /** No more shadows: none are drawn from now on, and no dot looks for them. */
  stop: () => void;
  /** Half the width of the box as it was last drawn; 0 before the first. */
  readonly halfWidth: number;
  /** How far the sun turns between two drawings, in radians. */
  turnsBetween: number;
  readonly timesDrawn: number;
  readonly box: ShadowsBox;
}

const { shadows } = lightsConfig;
const FIRST = 0;
const SECOND = 1;

export function createCreepingShadows(
  lamp: DirectionalLight,
  renderer: WebGLRenderer,
): CreepingShadows {
  const shadow = lamp.shadow as DirectionalLightShadow & TwoDrawings;
  shadow.lean = new Vector4();
  shadow.level = new Vector4();
  const shadowCamera = shadow.camera;
  const box = createPlacedShadowsBox(shadowCamera);

  // What each of the two drawings was made for, and how far it slides a thing for each metre of height.
  const drawnFor = [new Vector3(), new Vector3()];
  const slides = [new Vector3(), new Vector3()];
  let latest = SECOND;
  /** How far the shadows have gone from the drawing before to the latest, 0 to 1. */
  let gone = 1;
  let wasLive = false;
  let isStopped = false;
  let turnsBetween: number = shadows.turnsBetween;
  let timesDrawn = 0;
  /** Whether the drawing due goes into both halves of the picture. */
  let isIntoBoth = true;
  /** Whether it is drawn only because the box has moved on. */
  let hasOnlyMoved = false;

  const slid = new Matrix4();
  const slide = new Vector3();
  const between = new Vector3();

  function askForDrawing(): void {
    renderer.shadowMap.needsUpdate = true;
    timesDrawn++;
  }

  /** Places the box anew, seen from `towards`, for one drawing that goes into both halves. */
  function placeBox(towards: Vector3, half: number, middleWanted: Vector3): void {
    box.place(towards, half, middleWanted);
    for (const which of [FIRST, SECOND]) {
      drawnFor[which].copy(towards);
      slides[which].set(0, 0, 0);
    }
    gone = 1;
    isIntoBoth = true;
  }

  /** Tells the shader where the box lies, and how far it has gone from the one drawing to the other. */
  function tellShader(): void {
    shadow.normalBias = (shadows.normalBiasInDots * 2 * box.halfWidth) / shadows.mapSize;
    shadow.level.copy(box.level);
    const second = latest === SECOND ? gone : 1 - gone;
    slide.lerpVectors(slides[FIRST], slides[SECOND], second);
    box.slideBy(slide, slid);
    shadow.matrix.multiplyMatrices(box.intoPicture, slid);
    between.subVectors(slides[SECOND], slides[FIRST]);
    const e = box.intoPicture.elements;
    const { x, y, z } = between;
    shadow.lean.set(
      e[0] * x + e[4] * y + e[8] * z,
      e[1] * x + e[5] * y + e[9] * z,
      e[2] * x + e[6] * y + e[10] * z,
      second,
    );
  }

  // three.js asks this as it begins to draw the shadows: here it is leant for the drawing due.
  const intoView = new Matrix4();
  shadow.updateMatrices = () => {
    if (isIntoBoth) tellShader();
    box.slideBy(slides[latest], slid);
    shadowCamera.matrixWorldInverse.multiplyMatrices(box.viewFrom, slid);
    intoView.multiplyMatrices(shadowCamera.projectionMatrix, shadowCamera.matrixWorldInverse);
    // (three.js's types have this for a number)
    (shadow.getFrustum() as unknown as Frustum).setFromProjectionMatrix(intoView);
  };

  // The drawing goes into its own half of every dot: a depth is written in two of a dot's four colours, and
  // the other two are held as they are.
  const { shadowMap } = renderer;
  const drawShadows = shadowMap.render.bind(shadowMap);
  shadowMap.render = (lights, scene, camera) => {
    if (!shadowMap.needsUpdate) return;
    // (three.js's types say there is always a picture; there is none until the first is drawn)
    const isNewPicture = (shadow.map as object | null) === null;
    const { color } = renderer.state.buffers;
    const gl = renderer.getContext();
    color.setMask(true);
    if (!isIntoBoth && !isNewPicture) {
      const isSecond = latest === SECOND;
      gl.colorMask(!isSecond, !isSecond, isSecond, isSecond);
      color.setLocked(true);
    }
    drawShadows(lights, scene, camera);
    color.setLocked(false);
    gl.colorMask(true, true, true, true);
  };

  const shadowsFall = { x: 0, z: 0 };

  return {
    follow(lampDirection, isLive, half, middleWanted) {
      if (isStopped) return;
      const turned = lampDirection.distanceTo(drawnFor[latest]);
      const isAtOnce = !isLive || !wasLive || turned > turnsBetween * shadows.leapsAfterTurns;
      wasLive = isLive;
      if (isAtOnce) {
        hasOnlyMoved = false;
        placeBox(lampDirection, half, middleWanted);
        // (a dark lamp's shadows are not drawn; they are when it shines again)
        if (isLive) askForDrawing();
      } else {
        const isBoxWantedElsewhere = box.isWantedElsewhere(half, middleWanted);
        // (the box is placed anew only once the shadows have gone all the way to the latest drawing, or they
        // would leap: so they are hurried there)
        if (isBoxWantedElsewhere) gone += 1 / shadows.hurriedInFrames;
        gone = Math.min(1, Math.max(gone, turned / turnsBetween));
        if (gone === 1) {
          const isLeantFar = drawnFor[latest].distanceTo(box.from) > shadows.leansNoFurther;
          if (isBoxWantedElsewhere || isLeantFar) {
            hasOnlyMoved = true;
            placeBox(drawnFor[latest], half, middleWanted);
            askForDrawing();
          } else if (turned >= turnsBetween) {
            latest = 1 - latest;
            drawnFor[latest].copy(lampDirection);
            box.slideFor(lampDirection, slides[latest]);
            gone = 0;
            isIntoBoth = false;
            hasOnlyMoved = false;
            askForDrawing();
          }
        }
      }
      // (Not of a box that is yet to be drawn: what is under the sea is drawn before the shadows are, and
      // would look for them there where they are not. It is told as the drawing begins.)
      if (!renderer.shadowMap.needsUpdate || !isIntoBoth) tellShader();
    },
    stop() {
      isStopped = true;
      // (everything lies beyond the far side of the picture, where a shader takes it for lit and reads nothing)
      shadow.matrix.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1);
      shadow.lean.set(0, 0, 0, 0);
    },
    get halfWidth() {
      return box.halfWidth;
    },
    get turnsBetween() {
      return turnsBetween;
    },
    set turnsBetween(radians) {
      turnsBetween = radians;
    },
    get timesDrawn() {
      return timesDrawn;
    },
    box: {
      get shadowsFall() {
        const { x, y, z } = drawnFor[latest];
        const height = Math.max(y, Math.sin(shadows.raysMeetGroundAt));
        shadowsFall.x = -x / height;
        shadowsFall.z = -z / height;
        return shadowsFall;
      },
      get hasOnlyMoved() {
        return hasOnlyMoved;
      },
      holds: (x, y, z, reach) => box.holds(x, y, z, reach, slides[latest]),
    },
  };
}
