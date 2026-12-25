import { Matrix4, Vector3, Vector4, type OrthographicCamera } from 'three';
import { lengthOfSides } from '../core/maths';
import { lightsConfig } from './lights-config';

// The box of the world that is drawn into the shadows' picture, as it was last placed: seen from the lamp as it stood
// then. For a lamp that has turned since, the world is leant in it: each thing is slid level by its height over the
// ground, until the lamp's rays through it run as they did when the box was placed (creeping-shadows.ts).

export interface PlacedShadowsBox {
  /** The way to the lamp the box is seen from. */
  readonly from: Vector3;
  /** Half its width; 0 before it is first placed. */
  readonly halfWidth: number;
  /** What the shadows' camera sees it by. */
  readonly viewFrom: Matrix4;
  /** From the world into the picture's measure, 0 to 1 each way. */
  readonly intoPicture: Matrix4;
  /** With a place in the picture's measure: how high over the ground it stands. */
  readonly level: Vector4;
  /** Places it anew, with its middle as near the one wanted as its steps allow. */
  place(towards: Vector3, half: number, middleWanted: Vector3): void;
  isWantedElsewhere(half: number, middleWanted: Vector3): boolean;
  /** How far a thing a metre over the ground is slid, for rays from `towards` to run along `from`. */
  slideFor(towards: Vector3, into: Vector3): void;
  /** Sets `slid` to slide each thing by `by` for each metre it stands over the ground. */
  slideBy(by: Vector3, slid: Matrix4): void;
  /** Whether a thing that reaches so far round a place is in it, once it is slid. */
  holds(x: number, y: number, z: number, reach: number, slide: Vector3): boolean;
}

const { shadows } = lightsConfig;
const UP = new Vector3(0, 1, 0);

export function createPlacedShadowsBox(shadowCamera: OrthographicCamera): PlacedShadowsBox {
  // The side it is seen from, its middle, and its axes across the rays.
  const from = new Vector3(0, 1, 0);
  const middle = new Vector3(Infinity, 0, 0);
  const right = new Vector3();
  const up = new Vector3();
  let halfWidth = 0;
  // The ground, that both drawings have in the same dots: a level plane, but with the sun near the
  // horizon tipped a little towards it, or its rays would never meet it.
  const groundsFace = new Vector3(0, 1, 0);
  const onGround = new Vector3();

  const level = new Vector4();
  const viewFrom = new Matrix4();
  const intoPicture = new Matrix4();
  const outOfPicture = new Matrix4();
  const wanted = new Vector3();
  const wantedRight = new Vector3();
  const wantedUp = new Vector3();

  /** Fills in `wanted`: the middle asked for, brought to a whole dot along the picture's own axes, or shadows shimmer. */
  function findWantedMiddle(towards: Vector3, half: number, middleWanted: Vector3): void {
    wanted.copy(middleWanted);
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

  function layGround(under: Vector3): void {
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
    onGround.set(under.x, shadows.groundLevel, under.z);
  }

  function pointCamera(): void {
    const reach = halfWidth * shadows.reachPerHalfWidth + shadows.reachExtra;
    shadowCamera.left = shadowCamera.bottom = -halfWidth;
    shadowCamera.right = shadowCamera.top = halfWidth;
    shadowCamera.near = 1;
    shadowCamera.far = reach * 2;
    shadowCamera.updateProjectionMatrix();
    shadowCamera.position.copy(from).multiplyScalar(reach).add(middle);
    shadowCamera.lookAt(middle);
    shadowCamera.updateMatrixWorld();
    viewFrom.copy(shadowCamera.matrixWorldInverse);
  }

  /** Finds how the world lies in the picture as the camera now sees it, and how high over the ground a place there is. */
  function measureWorld(): void {
    // prettier-ignore
    intoPicture.set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1,
    );
    intoPicture.multiply(shadowCamera.projectionMatrix).multiply(viewFrom);
    outOfPicture.copy(intoPicture).invert();
    const e = outOfPicture.elements;
    const { x, y, z } = groundsFace;
    level.set(
      x * e[0] + y * e[1] + z * e[2],
      x * e[4] + y * e[5] + z * e[6],
      x * e[8] + y * e[9] + z * e[10],
      x * e[12] + y * e[13] + z * e[14] - groundsFace.dot(onGround),
    );
  }

  return {
    from,
    get halfWidth() {
      return halfWidth;
    },
    viewFrom,
    intoPicture,
    level,

    place(towards, half, middleWanted) {
      from.copy(towards);
      findWantedMiddle(from, half, middleWanted);
      middle.copy(wanted);
      right.copy(wantedRight);
      up.copy(wantedUp);
      halfWidth = half;
      layGround(middleWanted);
      pointCamera();
      measureWorld();
    },

    isWantedElsewhere(half, middleWanted) {
      findWantedMiddle(from, half, middleWanted);
      return half !== halfWidth || wanted.distanceToSquared(middle) > shadows.moveThresholdSquared;
    },

    slideFor(towards, into) {
      into.copy(from).divideScalar(from.dot(groundsFace));
      into.addScaledVector(towards, -1 / towards.dot(groundsFace));
    },

    slideBy({ x, y, z }, slid) {
      const { x: nx, y: ny, z: nz } = groundsFace;
      const under = -groundsFace.dot(onGround);
      // prettier-ignore
      slid.set(
        1 + x * nx, x * ny, x * nz, x * under,
        y * nx, 1 + y * ny, y * nz, y * under,
        z * nx, z * ny, 1 + z * nz, z * under,
        0, 0, 0, 1,
      );
    },

    holds(x, y, z, reach, { x: slideX, y: slideY, z: slideZ }) {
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
  };
}
