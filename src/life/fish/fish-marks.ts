import { clamp, lengthOfSides, mix, smoothstep, type Rgb } from '../../core/maths';
import { mixed } from '../../core/triples';
import type { Station } from './fish-kind';

// What the kinds of fish are marked with: each says how much of a mark, or which colour, is at a point of the side.

/** 1 inside an ellipse round a point and 0 outside, over a soft edge. */
export function spot(
  x: number,
  y: number,
  middle: readonly [number, number],
  reach: number,
  tall = 1,
): number {
  return smoothstep(1.15, 0.85, lengthOfSides(x - middle[0], (y - middle[1]) / tall) / reach);
}

/** How far up the side a point is: 0 at the belly's line and 1 at the back's; beyond them it is on a fin. */
export function upTheSide(body: readonly Station[], x: number, y: number): number {
  let next = body.findIndex(([at]) => at <= x);
  if (next === -1) next = body.length - 1;
  if (next === 0) next = 1;
  const [fromX, fromBack, fromBelly] = body[next - 1];
  const [toX, toBack, toBelly] = body[next];
  const share = clamp((x - fromX) / (toX - fromX), 0, 1);
  const back = mix(fromBack, toBack, share);
  const belly = mix(fromBelly, toBelly, share);
  return (y - belly) / (back - belly);
}

/** Rows of scales, each row half a scale on from the next: 0 in the middle of one, 1 at its rim. */
export function scaleRim(x: number, y: number, size: number): number {
  const row = Math.floor(y / (0.8 * size));
  const alongRow = x / size + (row % 2 === 0 ? 0 : 0.5);
  const across = alongRow - Math.floor(alongRow) - 0.5;
  const down = y / (0.8 * size) - row - 0.5;
  return smoothstep(0.32, 0.56, lengthOfSides(across, down));
}

export const BLACK: Rgb = [0.03, 0.03, 0.04];

/** An eye: a black pupil in a ring. */
export function withEye(
  colour: Rgb,
  x: number,
  y: number,
  at: readonly [number, number],
  reach: number,
  ring: Rgb,
): Rgb {
  const ringed = mixed(colour, ring, spot(x, y, at, reach));
  return mixed(ringed, BLACK, spot(x, y, at, 0.58 * reach));
}

/** 1 on a fin and 0 on the body: beyond the back's line and the belly's, and on the tail from its root. */
export function onAFin(up: number, x: number, tailsRoot: readonly [number, number]): number {
  return Math.max(
    smoothstep(1, 1.12, up),
    smoothstep(0, -0.12, up),
    smoothstep(tailsRoot[0], tailsRoot[1], x),
  );
}
