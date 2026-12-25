import type { Triple } from '../../core/maths';
import type { Gathered, RosetteLeaf } from './rosette-leaf';

// What a rosette bears beside its leaves, its flowers, buds and fruit, is coloured by its corners
// alone, and reads a patch of plain white painted into the top left corner of the leaf's picture,
// where no kind's leaf lies. (In the bottom right one it covered Cordia's tip, and every leaf of
// it ended in white.)
const PLAIN_PATCH = 64;

/** A leaf's picture with a patch of plain white in its corner, for what is coloured by its corners alone. */
export function withPlainPatch(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the leaf's picture cannot be drawn on");
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PLAIN_PATCH, PLAIN_PATCH);
  return picture;
}

/** Where in a leaf's picture the plain patch's middle is, as texture coordinates. */
export function plainSpotOf({ width, height }: RosetteLeaf['picture']): readonly [number, number] {
  return [PLAIN_PATCH / 2 / width, 1 - PLAIN_PATCH / 2 / height];
}

/** Whether the place in the picture that a shader calls `at` is on that patch: a flower's or a fruit's is. */
export function readsPlainPatch(
  { width, height }: { width: number; height: number },
  at: string,
): string {
  return `${at}.x < ${(PLAIN_PATCH / width).toFixed(4)} && ${at}.y > ${(1 - PLAIN_PATCH / height).toFixed(4)}`;
}

/** A triangle that reads one spot of the picture, coloured at each corner and facing `normal`. */
export function addPlain(
  { positions, uvs, normals, colours }: Gathered,
  corners: readonly (readonly [point: Triple, colour: Triple])[],
  normal: Triple,
  readAt: readonly [u: number, v: number],
): void {
  for (const [point, colour] of corners) {
    positions.push(...point);
    normals.push(...normal);
    uvs.push(...readAt);
    colours.push(...colour);
  }
}
