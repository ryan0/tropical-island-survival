import { Matrix4, Vector3, type BufferGeometry } from 'three';

// A ball about each plant, which holds all of it however the wind blows: the eye and the lamp are asked
// by it whether any of the plant may be in view, or throw a shadow into the shadows' picture.
//
// (They were balls about the foot, by one reach written down for each kind: 23 metres for every palm's
// trunk, so that a twenty-fifth of a frame's corners were drawn for nothing; and 8 for a tree that stands
// 18 tall, so that its leaves were missing from the corner of a view they hung into, 25 December 2026.)

/** How the wind moves a kind: its leaves and boughs stir where they are, or each instance is blown about its own origin, as a frond is. */
export type Blown = 'stirred' | 'about its origin';

// How far out of its ball in a calm a full wind may move a plant's corner: by a share of the ball, and so
// much more (m). The top of the tallest palm, 24 m up, goes 1.3 m with a gust, a low bush's 0.8.
const STIRS_WITHIN = { share: 0.1, more: 0.5 } as const;

// The wind straightens a frond's rib and lifts its leaflets, which lie bent and hang in its shape:
// so much further from its origin a corner of it may come.
const STRAIGHTENED = 1.4;

/** A ball's numbers: x, y, z and radius. */
export const NUMBERS_IN_A_BALL = 4;
const NUMBERS_IN_A_MATRIX = 16;

/** Balls of one size about the origins of things' first instances. */
export function ballsOfOneSize(
  radius: number,
  matrices: Float32Array,
  firstOf: Uint32Array,
): Float32Array {
  const balls = new Float32Array((firstOf.length - 1) * NUMBERS_IN_A_BALL);
  for (let thing = 0; thing < firstOf.length - 1; thing++) {
    const [x, y, z] = matrices.subarray(firstOf[thing] * NUMBERS_IN_A_MATRIX + 12);
    balls.set([x, y, z, radius], thing * NUMBERS_IN_A_BALL);
  }
  return balls;
}

/** The ball that holds every one of some shapes. */
function ballOf(shapes: readonly BufferGeometry[], blown: Blown) {
  const balls = shapes.map((shape) => {
    shape.computeBoundingSphere();
    if (shape.boundingSphere === null) throw new Error('a shape with no corners');
    return shape.boundingSphere;
  });
  const middle = blown === 'stirred' ? balls[0].center.clone() : new Vector3();
  const holdsAll = Math.max(
    ...balls.map(({ center, radius }) => middle.distanceTo(center) + radius),
  );
  return { middle, radius: blown === 'stirred' ? holdsAll : holdsAll * STRAIGHTENED };
}

/**
 * The balls about plants that are drawn with any of these shapes, one after another. `firstOf` has
 * the number of each plant's first instance, and of the one after the last.
 */
export function ballsAbout(
  shapes: readonly BufferGeometry[],
  blown: Blown,
  matrices: Float32Array,
  firstOf: Uint32Array,
): Float32Array {
  const ball = ballOf(shapes, blown);
  const balls = new Float32Array((firstOf.length - 1) * NUMBERS_IN_A_BALL);
  const stands = new Matrix4();
  for (let plant = 0; plant < firstOf.length - 1; plant++) {
    const middle = new Vector3();
    let radius = 0;
    for (let instance = firstOf[plant]; instance < firstOf[plant + 1]; instance++) {
      stands.fromArray(matrices, instance * NUMBERS_IN_A_MATRIX);
      const at = ball.middle.clone().applyMatrix4(stands);
      if (instance === firstOf[plant]) middle.copy(at);
      radius = Math.max(radius, middle.distanceTo(at) + ball.radius * stands.getMaxScaleOnAxis());
    }
    const stirred = radius * (1 + STIRS_WITHIN.share) + STIRS_WITHIN.more;
    balls.set([middle.x, middle.y, middle.z, stirred], plant * NUMBERS_IN_A_BALL);
  }
  return balls;
}
