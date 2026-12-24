import type { BufferGeometry } from 'three';
import { lengthOfSides } from '../../core/maths';

// Cuts a card out of the ground's own triangles, so that it lies in them exactly. A card laid by
// the height under its corners dips below the ground wherever two of the ground's triangles meet
// in a ridge under it, and shows a straight cut edge there.

/** A place on the ground level with the page's x and z. */
export type Level = readonly [x: number, z: number];

/** A corner of a card: how far along and aside it lies, 0 to 1 each, and how high the ground is there. */
type CardCorner = [along: number, aside: number, height: number];

/** A flat piece of a card, its corners in the order the ground's own are. */
export type CardPiece = readonly Readonly<CardCorner>[];

/**
 * The pieces of ground under a card, given one corner of it and its two sides. Where the ground
 * under it is so nearly flat that a single piece lies clear of it and close to it, it is one piece.
 */
export type CutFromGround = (corner: Level, long: Level, wide: Level) => CardPiece[];

/** The land's triangles are found by squares of this side (m): none of them is longer. */
const SQUARE = 2;
/**
 * A card in one piece may lie over the ground under it by this share of its longer side, and by so
 * much at most (m): it takes a quarter of the triangles. Any higher over a hollow, and the shade of
 * the tree that stands in it is a black band on the bark.
 */
const CLEAR_BY = 0.02;
const CLEAR_AT_MOST = 0.02;
/** A piece smaller than this share of its card is left out. */
const LEAST_PIECE = 0.0005;

/** What is left of a piece on the inner side of a line across the card. */
function cutAt(piece: CardCorner[], axis: 0 | 1, limit: 0 | 1): CardCorner[] {
  const inside = (corner: CardCorner) => (limit === 0 ? corner[axis] : 1 - corner[axis]);
  const left: CardCorner[] = [];
  piece.forEach((corner, i) => {
    const next = piece[(i + 1) % piece.length];
    const here = inside(corner);
    const there = inside(next);
    if (here >= 0) left.push(corner);
    if (here >= 0 !== there >= 0) {
      const share = here / (here - there);
      left.push([
        corner[0] + (next[0] - corner[0]) * share,
        corner[1] + (next[1] - corner[1]) * share,
        corner[2] + (next[2] - corner[2]) * share,
      ]);
    }
  });
  return left;
}

function areaOf(piece: CardCorner[]): number {
  let twice = 0;
  piece.forEach(([along, aside], i) => {
    const [nextAlong, nextAside] = piece[(i + 1) % piece.length];
    twice += along * nextAside - nextAlong * aside;
  });
  return Math.abs(twice) / 2;
}

/** The whole card as one piece, raised clear of the ground's pieces; null if that is too far. */
function asOnePiece(pieces: readonly CardPiece[], longerSide: number): CardPiece | null {
  const atCorner = (along: number, aside: number): CardCorner | undefined => {
    for (const piece of pieces) {
      for (const corner of piece) {
        const away = Math.abs(corner[0] - along) + Math.abs(corner[1] - aside);
        if (away < 1e-4) return [along, aside, corner[2]];
      }
    }
    return undefined;
  };
  const start = atCorner(0, 0);
  const side = atCorner(0, 1);
  const across = atCorner(1, 1);
  const end = atCorner(1, 0);
  if (!start || !side || !across || !end) return null;

  // (level with the three corners, and with the fourth or over it)
  const alongRises = Math.max(end[2] - start[2], across[2] - side[2]);
  const asideRises = side[2] - start[2];
  let raised = 0;
  let hollow = 0;
  for (const piece of pieces) {
    for (const [along, aside, height] of piece) {
      const overCard = height - start[2] - alongRises * along - asideRises * aside;
      raised = Math.max(raised, overCard);
      hollow = Math.max(hollow, -overCard);
    }
  }
  if (raised + hollow > Math.min(CLEAR_BY * longerSide, CLEAR_AT_MOST)) return null;
  const from = start[2] + raised;
  return [
    [0, 0, from],
    [0, 1, from + asideRises],
    [1, 1, from + asideRises + alongRises],
    [1, 0, from + alongRises],
  ];
}

export function cutterOfGround(ground: BufferGeometry): CutFromGround {
  const places = ground.getAttribute('position').array;
  const order = ground.index?.array;
  if (order === undefined) throw new Error('ground whose triangles do not share corners');
  const nameOf = (column: number, row: number) => (row + 512) * 1024 + column + 512;

  // Each triangle of dry land, by the square its lowest x and z lie in.
  const inSquare = new Map<number, number[]>();
  for (let i = 0; i < order.length; i += 3) {
    const a = order[i] * 3;
    const b = order[i + 1] * 3;
    const c = order[i + 2] * 3;
    if (places[a + 1] <= 0 || places[b + 1] <= 0 || places[c + 1] <= 0) continue;
    const square = nameOf(
      Math.floor(Math.min(places[a], places[b], places[c]) / SQUARE),
      Math.floor(Math.min(places[a + 2], places[b + 2], places[c + 2]) / SQUARE),
    );
    const others = inSquare.get(square);
    if (others === undefined) inSquare.set(square, [i]);
    else others.push(i);
  }

  return ([x, z], [longX, longZ], [wideX, wideZ]) => {
    const turned = longX * wideZ - longZ * wideX;
    const cornerOf = (corner: number): CardCorner => {
      const awayX = places[corner * 3] - x;
      const awayZ = places[corner * 3 + 2] - z;
      return [
        (awayX * wideZ - awayZ * wideX) / turned,
        (awayZ * longX - awayX * longZ) / turned,
        places[corner * 3 + 1],
      ];
    };
    const pieces: CardPiece[] = [];
    // (a triangle that reaches in here may begin a square further back)
    const firstColumn = Math.floor((x + Math.min(0, longX) + Math.min(0, wideX)) / SQUARE) - 1;
    const lastColumn = Math.floor((x + Math.max(0, longX) + Math.max(0, wideX)) / SQUARE);
    const firstRow = Math.floor((z + Math.min(0, longZ) + Math.min(0, wideZ)) / SQUARE) - 1;
    const lastRow = Math.floor((z + Math.max(0, longZ) + Math.max(0, wideZ)) / SQUARE);
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        for (const i of inSquare.get(nameOf(column, row)) ?? []) {
          let piece = [cornerOf(order[i]), cornerOf(order[i + 1]), cornerOf(order[i + 2])];
          piece = cutAt(cutAt(piece, 0, 0), 0, 1);
          piece = cutAt(cutAt(piece, 1, 0), 1, 1);
          if (piece.length > 2 && areaOf(piece) > LEAST_PIECE) pieces.push(piece);
        }
      }
    }
    const onePiece = asOnePiece(
      pieces,
      Math.max(lengthOfSides(longX, longZ), lengthOfSides(wideX, wideZ)),
    );
    return onePiece === null ? pieces : [onePiece];
  };
}
