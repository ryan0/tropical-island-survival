import { lengthOfSides } from '../../core/maths';
import type { RosetteLeaf } from './rosette-leaf';

// A rosette's leaf as it is cut to its outline (rosette-leaf.ts), and where its picture is read
// within that.

/** Of the corners a leaf may have, so many times its outline's points are on its edge, and the rest on its midrib. */
const CORNERS_ON_ITS_EDGE = 1.5;

/**
 * Where a leaf's corners are, for an outline of so many points: along its midrib, and along its
 * edge, which is a curve through those points. The edge has more than the midrib: with one for
 * one a leaf at arm's length was cut from paper with straight snips, and its midrib, bent only
 * where its edge had a point, had a kink in it.
 */
export function cornersOf(outline: RosetteLeaf['outline']): {
  onMidrib: readonly number[];
  onEdge: RosetteLeaf['outline'];
} {
  const points = [[0, 0.02] as const, ...outline];
  const last = points.length - 1;
  const steps = Math.round(outline.length * CORNERS_ON_ITS_EDGE);
  const alongMidrib = 2 * outline.length - steps + 1;
  // (past the tip the curve goes on down the other edge, where the tip is round, and straight on
  // where it is a point)
  const [beforeTip, edgeBeforeTip] = points[last - 1];
  const tipIsRound = edgeBeforeTip > 1 - beforeTip;
  const past = tipIsRound
    ? ([beforeTip, -edgeBeforeTip] as const)
    : ([2 - beforeTip, -edgeBeforeTip] as const);
  const before = [-points[1][0], 2 * points[0][1] - points[1][1]] as const;
  const point = (at: number) => (at < 0 ? before : at > last ? past : points[at]);
  // How the curve runs through a point: as the line between its neighbours does, and no faster
  // than its shorter side, or it would overrun a point that has another close by.
  const runsThrough = (at: number): readonly [number, number] => {
    const [a, b, c] = [point(at - 1), point(at), point(at + 1)];
    const alongIt = [c[0] - a[0], c[1] - a[1]] as const;
    const shorter = Math.min(
      lengthOfSides(b[0] - a[0], b[1] - a[1]),
      lengthOfSides(c[0] - b[0], c[1] - b[1]),
    );
    const by = Math.min(0.5, shorter / Math.max(1e-6, lengthOfSides(...alongIt)));
    return [alongIt[0] * by, alongIt[1] * by];
  };
  const onEdge = Array.from({ length: steps + 1 }, (_, step) => {
    const at = (step / steps) * last;
    const piece = Math.min(last - 1, Math.floor(at));
    const t = at - piece;
    const [from, to] = [points[piece], points[piece + 1]];
    const [setsOut, arrives] = [runsThrough(piece), runsThrough(piece + 1)];
    const curved = (axis: 0 | 1) =>
      from[axis] * (1 + 2 * t) * (1 - t) ** 2 +
      setsOut[axis] * t * (1 - t) ** 2 +
      to[axis] * t * t * (3 - 2 * t) -
      arrives[axis] * t * t * (1 - t);
    return [curved(0), Math.max(0, curved(1))] as const;
  });
  return {
    onMidrib: Array.from({ length: alongMidrib + 1 }, (_, step) => step / alongMidrib),
    onEdge,
  };
}

/** Where a leaf's picture is read, in its dots, at a share of the way along and so far from its midrib (a share of its length). */
function pictureAt(
  { picture, readInside, stalk = 0 }: RosetteLeaf,
  along: number,
  edge: number,
): readonly [x: number, y: number] {
  const [stalkX, stalkY] = picture.stalk;
  const alongX = picture.tip[0] - stalkX;
  const alongY = picture.tip[1] - stalkY;
  // (the half of the picture's leaf that is read for both of ours: the one to the left of the
  // way it grows, or the other)
  const half = picture.readsOtherHalf === true ? -1 : 1;
  const pictureLength = lengthOfSides(alongX, alongY);
  // Along the midrib, and out to the leaf's upper edge for both sides.
  const onTheBlade = Math.max(0, (along - stalk) / (1 - stalk));
  const read = readInside.fromStalk + (1 - readInside.fromStalk) * onTheBlade * 0.97;
  const aside =
    ((picture.midribBows ?? 0) * 4 * read * (1 - read) + edge * readInside.edge * pictureLength) *
    half;
  return [
    stalkX + alongX * read + (alongY / pictureLength) * aside,
    stalkY + alongY * read - (alongX / pictureLength) * aside,
  ];
}

export function textureAt(
  kind: RosetteLeaf,
  along: number,
  edge: number,
): readonly [number, number] {
  const [x, y] = pictureAt(kind, along, edge);
  return [x / kind.picture.width, 1 - y / kind.picture.height];
}

/** The lines a leaf's picture is given (`withItsMidribAndMargin`): how wide in its dots, and how pale. */
export interface LeafsLines {
  midrib: { wideAtStalk: number; wideAtTip: number; colour: string };
  margin: { wide: number; colour: string };
}

/**
 * A leaf's picture with its midrib and its margin drawn along the lines they are read along. A
 * midrib, thick and near white, is what tells a leaf's upper side from a smooth green paddle, and
 * drawn at a leaf's size on the screen the photograph's own was gone; and a fleshy leaf's margin
 * is a pale line round it, for light gets through there: without it a leaf ended as a sheet of
 * paper does. (It is what gives a leaf its thickness, at no triangle's cost.)
 */
export function withItsMidribAndMargin(
  picture: HTMLCanvasElement,
  kind: RosetteLeaf,
  { midrib, margin }: LeafsLines,
): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the leaf's picture cannot be drawn on");
  context.lineJoin = 'round';
  context.strokeStyle = margin.colour;
  context.lineWidth = margin.wide;
  context.beginPath();
  for (const [along, edge] of cornersOf(kind.outline).onEdge) {
    context.lineTo(...pictureAt(kind, along, edge));
  }
  context.stroke();
  context.strokeStyle = midrib.colour;
  const pieces = 12;
  for (let piece = 0; piece < pieces; piece++) {
    const share = piece / pieces;
    context.lineWidth = midrib.wideAtStalk + (midrib.wideAtTip - midrib.wideAtStalk) * share;
    context.beginPath();
    context.moveTo(...pictureAt(kind, share, 0));
    context.lineTo(...pictureAt(kind, share + 1 / pieces, 0));
    context.stroke();
  }
  return picture;
}
