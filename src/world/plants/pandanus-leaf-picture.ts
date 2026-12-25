import { whatLiesRound } from './photographs';

// The leaf's picture (pictures/pandanus-leaf.webp, 512 by 256): its top rows half a living leaf
// from beside its midrib (the picture's top) to its edge, the next rows the same greyed, for a
// dead one, and the rows under those plain white. A leaf reads its half for both of its halves.
export const LEAF_PICTURE = {
  living: { midrib: 1 - 3 / 256, edge: 1 - 109 / 256 },
  dead: { midrib: 1 - 115 / 256, edge: 1 - 221 / 256 },
  plain: [0.5, 16 / 256] as const,
  /** The picture goes along a leaf once in so many metres. */
  metresAlong: 0.3,
  /** Where each half begins in it, and how many rows it has. */
  halves: [0, 112],
  rows: 112,
};

/**
 * How light a leaf is from its midrib to its edge, beside its mean: a channel along its midrib, a
 * pale ridge down the middle of each half, and a pale, toothed margin.
 */
const ACROSS_A_LEAF: readonly (readonly [across: number, light: number])[] = [
  [0, 0.62],
  [0.05, 0.7],
  [0.16, 0.95],
  [0.45, 1.13],
  [0.62, 1.04],
  [0.9, 0.9],
  [0.935, 0.92],
  [0.95, 1.5],
  [1, 1.55],
];
/** Its ribs and its grain stand out from the mean by this many levels at most (of 255): what is more is a spine, a fleck or a scar. */
const GRAIN_AT_MOST = 13;

/**
 * The leaf's picture as it is drawn. The photograph's own lights are taken out of it, and its
 * scars, for it is laid along a leaf every hand's length: with them each leaf had a row of dark
 * smudges down its middle, which were the spines of the edge beside it. Its ribs and grain are
 * kept, on the lights a leaf has across it. The rows under the leaves are painted white, for the
 * fruit, which is coloured by its corners alone.
 */
export function asPandanusLeaves(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the pandanus's picture cannot be drawn on");
  const { width } = picture;
  const { halves, rows } = LEAF_PICTURE;
  const { data: lies } = whatLiesRound(picture);
  for (const top of halves) {
    const half = context.getImageData(0, top, width, rows);
    const { data } = half;
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let at = channel; at < data.length; at += 4) sum += data[at];
      const mean = sum / (width * rows);
      for (let at = channel; at < data.length; at += 4) {
        const across = Math.floor(at / 4 / width) / (rows - 1);
        const grain = 1.6 * (data[at] - lies[top * width * 4 + at]);
        data[at] =
          mean * lightAcrossALeaf(across) +
          Math.max(-GRAIN_AT_MOST, Math.min(GRAIN_AT_MOST, grain));
      }
    }
    context.putImageData(half, 0, top);
  }
  context.fillStyle = '#fff';
  context.fillRect(0, 2 * rows, width, picture.height - 2 * rows);
  return picture;
}

/** `ACROSS_A_LEAF` at a share of the way from midrib to edge. */
function lightAcrossALeaf(across: number): number {
  const next = Math.max(
    1,
    ACROSS_A_LEAF.findIndex(([at]) => at >= across),
  );
  const [from, lightFrom] = ACROSS_A_LEAF[next - 1];
  const [to, lightTo] = ACROSS_A_LEAF[next];
  return lightFrom + ((lightTo - lightFrom) * (across - from)) / (to - from);
}
