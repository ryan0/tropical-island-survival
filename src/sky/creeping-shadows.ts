import {
  Matrix4,
  Vector3,
  Vector4,
  type DirectionalLight,
  type DirectionalLightShadow,
  type Frustum,
  type WebGLRenderer,
} from 'three';
import { lengthOfSides } from '../core/maths';
import type { ShadowsBox } from '../world/gathered-instances';
import { lightsConfig } from './lights-config';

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
// (src/core/shadow-reading.ts).

/** What the shader is told besides three.js's own of a lamp's shadows (tools/three-patches-plugin.ts hands it over). */
export interface TwoDrawings {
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
const UP = new Vector3(0, 1, 0);

export function createCreepingShadows(
  lamp: DirectionalLight,
  renderer: WebGLRenderer,
): CreepingShadows {
  const shadow = lamp.shadow as DirectionalLightShadow & TwoDrawings;
  shadow.lean = new Vector4();
  shadow.level = new Vector4();
  const shadowCamera = shadow.camera;

  // The box as it was last placed: the side it is seen from, its middle, and its axes across the rays.
  const from = new Vector3(0, 1, 0);
  const middle = new Vector3(Infinity, 0, 0);
  const right = new Vector3();
  const up = new Vector3();
  let halfWidth = 0;
  // The ground, that both drawings have in the same dots: a level plane, but with the sun near the
  // horizon tipped a little towards it, or its rays would never meet it.
  const groundsFace = new Vector3(0, 1, 0);
  const onGround = new Vector3();

  // What each of the two drawings was made for, and how far it slides a thing for each metre of height.
  const drawnFor = [new Vector3(), new Vector3()];
  const slides = [new Vector3(), new Vector3()];
  let latest = SECOND;
  /** How far the shadows have gone from the drawing before to the latest, 0 to 1. */
  let gone = 1;
  let wasLive = false;
  let turnsBetween: number = shadows.turnsBetween;
  let timesDrawn = 0;
  /** Whether the drawing due goes into both halves of the picture. */
  let isIntoBoth = true;

  const viewFrom = new Matrix4();
  const intoPicture = new Matrix4();
  const outOfPicture = new Matrix4();
  const level = new Vector4();
  const slid = new Matrix4();
  const slide = new Vector3();
  const between = new Vector3();
  const wanted = new Vector3();
  const wantedRight = new Vector3();
  const wantedUp = new Vector3();

  /** Sets `slid` to slide each thing by `by` for each metre it stands over the ground. */
  function slideBy({ x, y, z }: Vector3): void {
    const { x: nx, y: ny, z: nz } = groundsFace;
    const under = -groundsFace.dot(onGround);
    // prettier-ignore
    slid.set(
      1 + x * nx, x * ny, x * nz, x * under,
      y * nx, 1 + y * ny, y * nz, y * under,
      z * nx, z * ny, 1 + z * nz, z * under,
      0, 0, 0, 1,
    );
  }

  /** How far a thing a metre over the ground is slid, for rays from `towards` to run along `from`. */
  function slideFor(towards: Vector3, into: Vector3): void {
    into.copy(from).divideScalar(from.dot(groundsFace));
    into.addScaledVector(towards, -1 / towards.dot(groundsFace));
  }

  // The box moves in steps of whole dots along the picture's own axes.
  function snapToDots(half: number, towards: Vector3): void {
    const step = (shadows.stepInDots * 2 * half) / shadows.mapSize;
    wantedRight.set(towards.z, 0, -towards.x);
    if (wantedRight.lengthSq() < shadows.overheadLimit) wantedRight.set(...shadows.overheadRight);
    wantedRight.normalize();
    wantedUp.crossVectors(towards, wantedRight);
    const alongRight = Math.round(wanted.dot(wantedRight) / step) * step;
    const alongUp = Math.round(wanted.dot(wantedUp) / step) * step;
    const towardsLamp = Math.round(wanted.dot(towards) / step) * step;
    wanted
      .set(0, 0, 0)
      .addScaledVector(wantedRight, alongRight)
      .addScaledVector(wantedUp, alongUp)
      .addScaledVector(towards, towardsLamp);
  }

  function hasBoxMoved(half: number, middleWanted: Vector3): boolean {
    wanted.copy(middleWanted);
    snapToDots(half, from);
    return half !== halfWidth || wanted.distanceToSquared(middle) > shadows.moveThresholdSquared;
  }

  function askForDrawing(): void {
    renderer.shadowMap.needsUpdate = true;
    timesDrawn++;
  }

  /** Places the box anew, seen from `towards`, for one drawing that goes into both halves. */
  function placeBox(towards: Vector3, half: number, middleWanted: Vector3): void {
    from.copy(towards);
    wanted.copy(middleWanted);
    snapToDots(half, from);
    middle.copy(wanted);
    right.copy(wantedRight);
    up.copy(wantedUp);
    halfWidth = half;

    groundsFace.copy(UP);
    const tip = shadows.raysMeetGroundAt - Math.asin(from.y);
    if (tip > 0) {
      const along = lengthOfSides(from.x, from.z);
      groundsFace.set(
        (from.x / along) * Math.sin(tip),
        Math.cos(tip),
        (from.z / along) * Math.sin(tip),
      );
    }
    onGround.set(middleWanted.x, shadows.groundLevel, middleWanted.z);

    const reach = half * shadows.reachPerHalfWidth + shadows.reachExtra;
    shadowCamera.left = shadowCamera.bottom = -half;
    shadowCamera.right = shadowCamera.top = half;
    shadowCamera.near = 1;
    shadowCamera.far = reach * 2;
    shadowCamera.updateProjectionMatrix();
    shadowCamera.position.copy(from).multiplyScalar(reach).add(middle);
    shadowCamera.lookAt(middle);
    shadowCamera.updateMatrixWorld();
    viewFrom.copy(shadowCamera.matrixWorldInverse);

    // prettier-ignore
    intoPicture.set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1,
    );
    intoPicture.multiply(shadowCamera.projectionMatrix).multiply(viewFrom);
    // (how high over the ground a place in the picture's measure stands)
    outOfPicture.copy(intoPicture).invert();
    const e = outOfPicture.elements;
    const { x, y, z } = groundsFace;
    level.set(
      x * e[0] + y * e[1] + z * e[2],
      x * e[4] + y * e[5] + z * e[6],
      x * e[8] + y * e[9] + z * e[10],
      x * e[12] + y * e[13] + z * e[14] - groundsFace.dot(onGround),
    );

    for (const which of [FIRST, SECOND]) {
      drawnFor[which].copy(towards);
      slides[which].set(0, 0, 0);
    }
    gone = 1;
    isIntoBoth = true;
  }

  /** Tells the shader where the box lies, and how far it has gone from the one drawing to the other. */
  function tellShader(): void {
    shadow.normalBias = (shadows.normalBiasInDots * 2 * halfWidth) / shadows.mapSize;
    shadow.level.copy(level);
    const second = latest === SECOND ? gone : 1 - gone;
    slide.lerpVectors(slides[FIRST], slides[SECOND], second);
    slideBy(slide);
    shadow.matrix.multiplyMatrices(intoPicture, slid);
    between.subVectors(slides[SECOND], slides[FIRST]);
    const e = intoPicture.elements;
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
    slideBy(slides[latest]);
    shadowCamera.matrixWorldInverse.multiplyMatrices(viewFrom, slid);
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

  return {
    follow(lampDirection, isLive, half, middleWanted) {
      const turned = lampDirection.distanceTo(drawnFor[latest]);
      const isAtOnce = !isLive || !wasLive || turned > turnsBetween * shadows.leapsAfterTurns;
      wasLive = isLive;
      if (isAtOnce) {
        placeBox(lampDirection, half, middleWanted);
        // (a dark lamp's shadows are not drawn; they are when it shines again)
        if (isLive) askForDrawing();
      } else {
        const isBoxWantedElsewhere = hasBoxMoved(half, middleWanted);
        // (the box is placed anew only once the shadows have gone all the way to the latest drawing, or they
        // would leap: so they are hurried there)
        if (isBoxWantedElsewhere) gone += 1 / shadows.hurriedInFrames;
        gone = Math.min(1, Math.max(gone, turned / turnsBetween));
        if (gone === 1) {
          const isLeantFar = drawnFor[latest].distanceTo(from) > shadows.leansNoFurther;
          if (isBoxWantedElsewhere || isLeantFar) {
            placeBox(drawnFor[latest], half, middleWanted);
            askForDrawing();
          } else if (turned >= turnsBetween) {
            latest = 1 - latest;
            drawnFor[latest].copy(lampDirection);
            slideFor(lampDirection, slides[latest]);
            gone = 0;
            isIntoBoth = false;
            askForDrawing();
          }
        }
      }
      // (Not of a box that is yet to be drawn: what is under the sea is drawn before the shadows are, and
      // would look for them there where they are not. It is told as the drawing begins.)
      if (!renderer.shadowMap.needsUpdate || !isIntoBoth) tellShader();
    },
    get halfWidth() {
      return halfWidth;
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
      holds(x, y, z, reach) {
        const { x: slideX, y: slideY, z: slideZ } = slides[latest];
        const height =
          (x - onGround.x) * groundsFace.x +
          (y - onGround.y) * groundsFace.y +
          (z - onGround.z) * groundsFace.z;
        const fromX = x + height * slideX - middle.x;
        const fromY = y + height * slideY - middle.y;
        const fromZ = z + height * slideZ - middle.z;
        const within = halfWidth + reach;
        return (
          Math.abs(fromX * right.x + fromY * right.y + fromZ * right.z) <= within &&
          Math.abs(fromX * up.x + fromY * up.y + fromZ * up.z) <= within
        );
      },
    },
  };
}
