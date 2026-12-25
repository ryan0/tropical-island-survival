import type { Triple } from '../../core/maths';
import type { AtlasRegion } from './leaf-atlas';
import type { LeafMass } from './leaf-masses';
import type { Corner, Shade, Shut, Triangles } from './plant-triangles';
import type { OutlinePoint, SprigOutline } from './sprig-outlines';

// The cards a mass of leaves is drawn with (leaf-masses.ts), each bearing a picture of a sprig: flat,
// folded, or a cup that opens as the eye comes near.

/** One sprig of a leaf mass, before it is drawn at its size. */
export interface Sprig {
  centre: Triple;
  /** Where it would be if its crown had no hollows. */
  centreWithoutHollows: Triple;
  /** Half the card, across and along, at size 1. */
  across: Triple;
  along: Triple;
  size: number;
  /** The corner of the sprig's cell of the atlas. */
  cell: readonly [u: number, v: number];
  /** How many cells across its card shows, from that one on, and how many times as wide as high it is: one unless it says. */
  cellsAcross?: 1 | 2;
  /** What its card is cut to. */
  outline: SprigOutline;
  shade: Shade;
  /** The normal it is lit with: the ball's surface where it sits, tipped up. */
  litAs: Triple;
}

export const WHOLE_SQUARE: readonly OutlinePoint[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
export const NOT_CUT: SprigOutline = { four: WHOLE_SQUARE, eight: WHOLE_SQUARE };

/** The four corners of a sprig's flat card, at a size. */
export function createCardCorners(sprig: Sprig, size: number): [Corner, Corner, Corner, Corner] {
  const [px, py, pz] = sprig.centre;
  const [u0, v0] = sprig.cell;
  const { shade, across, along, outline, cellsAcross = 1 } = sprig;
  const corner = ([x, y]: OutlinePoint): Corner => [
    px + (across[0] * x * cellsAcross + along[0] * y) * size,
    py + (across[1] * x * cellsAcross + along[1] * y) * size,
    pz + (across[2] * x * cellsAcross + along[2] * y) * size,
    u0 + (x + 1) * 0.25 * cellsAcross,
    v0 + (y + 1) * 0.25,
    ...sprig.litAs,
    shade,
  ];
  const [a, b, c, d] = outline.four;
  return [corner(a), corner(b), corner(c), corner(d)];
}

/** A sprig as it counts in its plant's reach and height: uncut, and not drawn into a hollow. */
export const asCounted = (sprig: Sprig): Sprig => ({
  ...sprig,
  centre: sprig.centreWithoutHollows,
  outline: NOT_CUT,
});

/**
 * Counts the corners a card has uncut in a shape's reach and height: the plants were planted by
 * those, and stand where they stood.
 */
export function countWhole(triangles: Triangles, uncut: readonly Corner[]): void {
  for (const corner of uncut) triangles.reachTo(corner);
}

export function addSprigCard(
  triangles: Triangles,
  sprig: Sprig,
  size: number,
  region: AtlasRegion | undefined,
): void {
  const [a, b, c, d] = createCardCorners(sprig, size);
  triangles.add(a, b, c, region);
  triangles.add(a, c, d, region);
}

/**
 * The corners of a sprig's card folded along one diagonal, two of them lifted and two let down
 * by `folds` of its half width: the two triangles of a flat card, facing two ways. A flat card
 * seen edge on is a line: a bush of them from beside it was streaks with the sky between, where
 * the cups they take over from are a full bank (a blind critic picked the hedge of cards out
 * for that, from 26 m).
 */
function foldedCorners(
  sprig: Sprig,
  size: number,
  folds: number,
): [Corner, Corner, Corner, Corner] {
  const [ax, ay, az] = sprig.across;
  const [ex, ey, ez] = sprig.along;
  const lift = folds * size;
  const out: Triple = [
    (ay * ez - az * ey) * lift,
    (az * ex - ax * ez) * lift,
    (ax * ey - ay * ex) * lift,
  ];
  const lifted = (corner: Corner, by: number): Corner => [
    corner[0] + out[0] * by,
    corner[1] + out[1] * by,
    corner[2] + out[2] * by,
    corner[3],
    corner[4],
    corner[5],
    corner[6],
    corner[7],
    corner[8],
  ];
  // (the fold runs through the card's middle, let down as far as the two corners on it: a
  // corner cut short of the square's is lifted by its share of the way out to it)
  const share = ([x]: OutlinePoint) => 2 * Math.abs(x) - 1;
  const [a, b, c, d] = createCardCorners(sprig, size);
  const { four } = sprig.outline;
  return [lifted(a, share(four[0])), lifted(b, -1), lifted(c, share(four[2])), lifted(d, -1)];
}

export function addFoldedCard(
  triangles: Triangles,
  sprig: Sprig,
  size: number,
  folds: number,
  region: AtlasRegion | undefined,
): void {
  const [a, b, c, d] = foldedCorners(sprig, size, folds);
  // (folded along the diagonal between the two corners let down)
  triangles.add(a, b, d, region);
  triangles.add(b, c, d, region);
  countWhole(triangles, foldedCorners(asCounted(sprig), size, folds));
}

// Close up a sprig is a cup of leaves: its card's middle sunk and its four corners raised, so
// that it has an inside and an outside, and is never the edge of a card.
const CUP_DEPTH = 0.42;
/** How far the light a corner is lit by leans in towards the cup's middle. */
const CUP_LIGHT_LEANS = 0.55;

export function addSprigCup(
  triangles: Triangles,
  sprig: Sprig,
  region: AtlasRegion | undefined,
): void {
  const { size } = sprig;
  const [px, py, pz] = sprig.centre;
  const [u0, v0] = sprig.cell;
  const [ax, ay, az] = sprig.across;
  const [ex, ey, ez] = sprig.along;
  // The way the card faces: out from the plant.
  const ox = ay * ez - az * ey;
  const oy = az * ex - ax * ez;
  const oz = ax * ey - ay * ex;
  const { shade } = sprig;
  const lift = CUP_DEPTH * size;
  const corner = (across: -1 | 1, along: -1 | 1): Corner => [
    px + (ax * across + ex * along) * size + ox * lift,
    py + (ay * across + ey * along) * size + oy * lift,
    pz + (az * across + ez * along) * size + oz * lift,
    u0 + (across + 1) * 0.25,
    v0 + (along + 1) * 0.25,
    sprig.litAs[0] - (ax * across + ex * along) * CUP_LIGHT_LEANS,
    sprig.litAs[1] - (ay * across + ey * along) * CUP_LIGHT_LEANS,
    sprig.litAs[2] - (az * across + ez * along) * CUP_LIGHT_LEANS,
    shade,
  ];
  // Shut, it is the flat card of the full shape: its corners not raised, and lit as the card is.
  const shut = (across: -1 | 1, along: -1 | 1): Shut => [
    px + (ax * across + ex * along) * size,
    py + (ay * across + ey * along) * size,
    pz + (az * across + ez * along) * size,
    ...sprig.litAs,
  ];
  const middle: Corner = [px, py, pz, u0 + 0.25, v0 + 0.25, ...sprig.litAs, shade];
  const shutMiddle: Shut = [px, py, pz, ...sprig.litAs];
  const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const shuts = [shut(-1, -1), shut(1, -1), shut(1, 1), shut(-1, 1)];
  for (let from = 0; from < 4; from++) {
    const to = (from + 1) % 4;
    triangles.addOpening(
      middle,
      corners[from],
      corners[to],
      region,
      shutMiddle,
      shuts[from],
      shuts[to],
    );
  }
}

/**
 * The corners of an outline on a sprig's standing cup, which is its card's middle where its twig
 * ends and its four sides folded up round that, so far that a leaf lying along the middle of a
 * side stands at `steepness` and is as long as it was on the flat card. A side rises evenly from
 * the middle to the square's edge: a place on it stands as high as it is far out, across or
 * along, whichever is the more. The folds between the sides are the square's diagonals, where
 * an outline has a corner.
 */
export function cupCorners(
  { centre, cell, across, along, litAs, size, shade }: Sprig,
  outline: readonly OutlinePoint[],
  steepness: number,
  { smaller, flatter } = { smaller: 1, flatter: 1 },
): Corner[] {
  const [px, py, pz] = centre;
  const [u0, v0] = cell;
  const [ax, ay, az] = across;
  const [ex, ey, ez] = along;
  const ox = ay * ez - az * ey;
  const oy = az * ex - ax * ez;
  const oz = ax * ey - ay * ex;
  const out = Math.cos(steepness) * size;
  const up = Math.sin(steepness) * size;
  return outline.map(([x, y]) => {
    const rises = up * flatter * Math.max(Math.abs(x), Math.abs(y));
    return [
      px + ((ax * x + ex * y) * out + ox * rises) * smaller,
      py + ((ay * x + ey * y) * out + oy * rises) * smaller,
      pz + ((az * x + ez * y) * out + oz * rises) * smaller,
      u0 + (x + 1) * 0.25,
      v0 + (y + 1) * 0.25,
      litAs[0] - (ax * x + ex * y) * CUP_LIGHT_LEANS,
      litAs[1] - (ay * x + ey * y) * CUP_LIGHT_LEANS,
      litAs[2] - (az * x + ez * y) * CUP_LIGHT_LEANS,
      shade,
    ];
  });
}

/** A sprig as a standing cup, cut to an outline (`cupCorners`). */
export function addStandingCup(
  triangles: Triangles,
  sprig: Sprig,
  outline: readonly OutlinePoint[],
  steepness: number,
  region: AtlasRegion | undefined,
  sinksUnder?: LeafMass['cupSinksUnder'],
): void {
  const { centre, cell, litAs, shade } = sprig;
  const middle: Corner = [...centre, cell[0] + 0.25, cell[1] + 0.25, ...litAs, shade];
  const corners = cupCorners(sprig, outline, steepness);
  if (sinksUnder === undefined) {
    for (let from = 0; from < corners.length; from++) {
      triangles.add(middle, corners[from], corners[(from + 1) % corners.length], region);
    }
    return;
  }
  const drawnIn = cupCorners(sprig, outline, steepness, sinksUnder);
  const whole = (at: Corner): Shut => [at[0], at[1], at[2], at[5], at[6], at[7]];
  for (let from = 0; from < corners.length; from++) {
    const to = (from + 1) % corners.length;
    triangles.addOpening(
      middle,
      drawnIn[from],
      drawnIn[to],
      region,
      whole(middle),
      whole(corners[from]),
      whole(corners[to]),
    );
  }
}

/** A sprig's flat card that is so many times as large when shut, and its own size open. */
export function addCardThatDrawsIn(
  triangles: Triangles,
  sprig: Sprig,
  larger: number,
  region: AtlasRegion | undefined,
): void {
  const open = createCardCorners(sprig, sprig.size);
  const shut = createCardCorners(sprig, sprig.size * larger).map((at): Shut => [
    at[0],
    at[1],
    at[2],
    at[5],
    at[6],
    at[7],
  ]);
  triangles.addOpening(open[0], open[1], open[2], region, shut[0], shut[1], shut[2]);
  triangles.addOpening(open[0], open[2], open[3], region, shut[0], shut[2], shut[3]);
}

/** A sprig's flat card that is there only close up: shut, it is a point at the sprig's middle. */
export function addCardThatOpens(
  triangles: Triangles,
  sprig: Sprig,
  region: AtlasRegion | undefined,
): void {
  const gone: Shut = [...sprig.centre, ...sprig.litAs];
  const card = createCardCorners(sprig, sprig.size);
  triangles.addOpening(card[0], card[1], card[2], region, gone, gone, gone);
  triangles.addOpening(card[0], card[2], card[3], region, gone, gone, gone);
}
